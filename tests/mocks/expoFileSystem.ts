export const mockDeleteFile = jest.fn();
export const mockWriteFile = jest.fn();

export class File extends Blob {
  uri: string;

  static downloadFileAsync = jest.fn(async (url: string) => new File(url));

  /** A uri, or a directory ({ uri }) and a file name, like the real class. */
  constructor(...parts: (string | { uri: string })[]) {
    super([]);
    this.uri = parts.map((part) => (typeof part === "string" ? part : part.uri)).join("");
  }

  async write(content: unknown) {
    mockWriteFile(this.uri, content);
  }

  get name() {
    return this.uri.split("/").pop() ?? "";
  }

  delete() {
    mockDeleteFile(this.uri);
  }
}

export const Paths = {
  cache: { uri: "file:///cache/" }
};
