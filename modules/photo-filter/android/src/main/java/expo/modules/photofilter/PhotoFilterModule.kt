package expo.modules.photofilter

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Matrix
import android.graphics.Paint
import android.media.ExifInterface
import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.UUID
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * The photo filters of the New Recorda review: a 4x5 color matrix (rows R, G, B, A; columns
 * R, G, B, A and an offset in 0-1) drawn over a photo, saved as a JPEG.
 */
class PhotoFilterModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PhotoFilter")

    // maxSize: longest side in pixels of the result (0 keeps the photo's size).
    // quality: JPEG quality, 0-1.
    AsyncFunction("applyColorMatrix") { uri: String, matrix: List<Double>, maxSize: Int, quality: Double ->
      if (matrix.size != 20) throw PhotoFilterException("expected 20 matrix values, got ${matrix.size}")
      val context = appContext.reactContext ?: throw PhotoFilterException("no Android context")
      val source = decode(context, Uri.parse(uri), maxSize)
        ?: throw PhotoFilterException("unable to read the photo")

      // Android's ColorMatrix takes the offsets in 0-255.
      val values = FloatArray(20) { i ->
        if (i % 5 == 4) (matrix[i] * 255).toFloat() else matrix[i].toFloat()
      }
      val output = Bitmap.createBitmap(source.width, source.height, Bitmap.Config.ARGB_8888)
      val paint = Paint(Paint.FILTER_BITMAP_FLAG).apply {
        colorFilter = ColorMatrixColorFilter(ColorMatrix(values))
      }
      Canvas(output).drawBitmap(source, 0f, 0f, paint)
      source.recycle()

      val file = File(context.cacheDir, "recorda-filter-${UUID.randomUUID()}.jpg")
      try {
        file.outputStream().use { stream ->
          val jpegQuality = (quality * 100).roundToInt().coerceIn(0, 100)
          if (!output.compress(Bitmap.CompressFormat.JPEG, jpegQuality, stream)) {
            throw PhotoFilterException("unable to encode the filtered photo")
          }
        }
      } finally {
        output.recycle()
      }
      Uri.fromFile(file).toString()
    }
  }

  /** The photo upright, downscaled to maxSize on its longest side when one is given. */
  private fun decode(context: Context, uri: Uri, maxSize: Int): Bitmap? {
    val resolver = context.contentResolver
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null

    var sampleSize = 1
    if (maxSize > 0) {
      while (max(bounds.outWidth, bounds.outHeight) / (sampleSize * 2) >= maxSize) sampleSize *= 2
    }
    val decodeOptions = BitmapFactory.Options().apply { inSampleSize = sampleSize }
    var bitmap = resolver.openInputStream(uri)?.use {
      BitmapFactory.decodeStream(it, null, decodeOptions)
    } ?: return null

    val longest = max(bitmap.width, bitmap.height)
    if (maxSize in 1 until longest) {
      val scale = maxSize.toFloat() / longest
      val scaled = Bitmap.createScaledBitmap(
        bitmap,
        (bitmap.width * scale).roundToInt().coerceAtLeast(1),
        (bitmap.height * scale).roundToInt().coerceAtLeast(1),
        true
      )
      if (scaled != bitmap) bitmap.recycle()
      bitmap = scaled
    }

    val degrees = resolver.openInputStream(uri)?.use {
      when (ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
        ExifInterface.ORIENTATION_ROTATE_90 -> 90f
        ExifInterface.ORIENTATION_ROTATE_180 -> 180f
        ExifInterface.ORIENTATION_ROTATE_270 -> 270f
        else -> 0f
      }
    } ?: 0f
    if (degrees == 0f) return bitmap
    val rotated = Bitmap.createBitmap(
      bitmap, 0, 0, bitmap.width, bitmap.height, Matrix().apply { postRotate(degrees) }, true
    )
    if (rotated != bitmap) bitmap.recycle()
    return rotated
  }
}

class PhotoFilterException(message: String) : CodedException(message)
