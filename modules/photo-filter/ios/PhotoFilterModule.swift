import CoreImage
import ExpoModulesCore
import ImageIO

/// The photo filters of the New Recorda review: a 4x5 color matrix (rows R, G, B, A; columns
/// R, G, B, A and an offset in 0-1) drawn over a photo with Core Image, saved as a JPEG.
public class PhotoFilterModule: Module {
  // The matrix is applied to gamma-encoded sRGB values, like the filters were designed (and
  // like Skia did). Core Image's default working space is linear, which would shift them.
  private let context: CIContext = {
    let srgb = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()
    return CIContext(options: [.workingColorSpace: srgb, .outputColorSpace: srgb])
  }()

  public func definition() -> ModuleDefinition {
    Name("PhotoFilter")

    // maxSize: longest side in pixels of the result (0 keeps the photo's size).
    // quality: JPEG quality, 0-1.
    AsyncFunction("applyColorMatrix") {
      (uri: String, matrix: [Double], maxSize: Int, quality: Double) -> String in
      guard matrix.count == 20 else {
        throw PhotoFilterException("expected 20 matrix values, got \(matrix.count)")
      }
      guard let url = URL(string: uri), let image = Self.load(url, maxSize: maxSize) else {
        throw PhotoFilterException("unable to read the photo")
      }

      func row(_ index: Int) -> CIVector {
        let base = index * 5
        return CIVector(
          x: CGFloat(matrix[base]),
          y: CGFloat(matrix[base + 1]),
          z: CGFloat(matrix[base + 2]),
          w: CGFloat(matrix[base + 3])
        )
      }

      let filtered = image.applyingFilter("CIColorMatrix", parameters: [
        "inputRVector": row(0),
        "inputGVector": row(1),
        "inputBVector": row(2),
        "inputAVector": row(3),
        "inputBiasVector": CIVector(
          x: CGFloat(matrix[4]),
          y: CGFloat(matrix[9]),
          z: CGFloat(matrix[14]),
          w: CGFloat(matrix[19])
        )
      ]).cropped(to: image.extent)

      let srgb = CGColorSpace(name: CGColorSpace.sRGB) ?? CGColorSpaceCreateDeviceRGB()
      let options = [
        kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption:
          min(max(quality, 0), 1)
      ]
      guard let data = self.context.jpegRepresentation(
        of: filtered,
        colorSpace: srgb,
        options: options
      ) else {
        throw PhotoFilterException("unable to encode the filtered photo")
      }

      let directory = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
        ?? FileManager.default.temporaryDirectory
      let file = directory.appendingPathComponent("recorda-filter-\(UUID().uuidString).jpg")
      do {
        try data.write(to: file, options: .atomic)
      } catch {
        throw PhotoFilterException("unable to save the filtered photo")
      }
      return file.absoluteString
    }
  }

  /// The photo upright. With a maxSize, ImageIO decodes it already downscaled, which is
  /// faster and lighter than decoding the full photo for a preview.
  private static func load(_ url: URL, maxSize: Int) -> CIImage? {
    if maxSize <= 0 {
      return CIImage(contentsOf: url, options: [.applyOrientationProperty: true])
    }
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: maxSize
    ]
    guard let thumbnail = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
    else { return nil }
    return CIImage(cgImage: thumbnail)
  }
}

final class PhotoFilterException: GenericException<String>, @unchecked Sendable {
  override var reason: String {
    "Unable to apply the photo filter: \(param)"
  }
}
