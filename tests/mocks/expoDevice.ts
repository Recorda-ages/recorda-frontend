export let isDevice = true;

/** Simulators and emulators report false; push registration skips them. */
export function setMockIsDevice(value: boolean) {
  isDevice = value;
}
