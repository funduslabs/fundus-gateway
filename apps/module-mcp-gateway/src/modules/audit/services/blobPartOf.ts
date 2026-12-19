/** Whether an `ArrayBuffer`, not a `SharedArrayBuffer`, backs a chunk. */
function isArrayBufferBacked(chunk: Uint8Array): chunk is Uint8Array<ArrayBuffer> {
  return chunk.buffer instanceof ArrayBuffer;
}

/**
 * A chunk of a stream as a part of a blob: the chunk itself when an `ArrayBuffer` backs it, as a fetch's
 * body does, otherwise a copy, since a blob takes no view of a `SharedArrayBuffer`.
 * @param chunk The chunk as the stream yielded it.
 * @returns The part of the blob.
 */
export function blobPartOf(chunk: Uint8Array): BlobPart {
  return isArrayBufferBacked(chunk) ? chunk : new Uint8Array(chunk);
}
