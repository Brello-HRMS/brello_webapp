/** Short, human readable browser + OS string, e.g. "Chrome 131 on macOS". */
export const describeBrowser = (ua: string = navigator.userAgent): string => {
  const version = (re: RegExp) => re.exec(ua)?.[1];
  const browser = version(/Edg\/(\d+)/)
    ? `Edge ${version(/Edg\/(\d+)/)}`
    : version(/Chrome\/(\d+)/)
      ? `Chrome ${version(/Chrome\/(\d+)/)}`
      : version(/Firefox\/(\d+)/)
        ? `Firefox ${version(/Firefox\/(\d+)/)}`
        : /Safari/.test(ua) && version(/Version\/(\d+)/)
          ? `Safari ${version(/Version\/(\d+)/)}`
          : 'Unknown browser';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Android/.test(ua)
      ? 'Android'
      : /iPhone|iPad/.test(ua)
        ? 'iOS'
        : /Mac OS X/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'unknown OS';
  return `${browser} on ${os}`;
};
