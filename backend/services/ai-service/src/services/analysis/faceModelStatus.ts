type FaceModelStatus = 'not_loaded' | 'loading' | 'loaded' | 'failed';

let status: FaceModelStatus = 'not_loaded';

export function setFaceModelStatus(nextStatus: FaceModelStatus): void {
  status = nextStatus;
}

export function getFaceModelStatus(): { available: boolean; status: FaceModelStatus } {
  return { available: status === 'loaded', status };
}
