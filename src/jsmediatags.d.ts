declare module 'jsmediatags' {
  interface Picture {
    format: string
    data: number[]
  }
  interface Tags {
    title?: string
    artist?: string
    album?: string
    year?: string
    genre?: string
    picture?: Picture
  }
  interface TagResult {
    tags: Tags
  }
  interface ReadCallbacks {
    onSuccess: (result: TagResult) => void
    onError: (error: { type: string; info: string }) => void
  }
  function read(file: File | Blob | ArrayBuffer | string, callbacks: ReadCallbacks): void
  export default { read }
}
