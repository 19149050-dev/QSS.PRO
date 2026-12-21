// Prepare each source once; cap simultaneous PDF decoding to avoid stalling Chrome.
export async function preparePrintPlans(files, load, { concurrency = 2, timeoutMs = 65000, createUrl = URL.createObjectURL.bind(URL), revokeUrl = URL.revokeObjectURL.bind(URL), toBlob = src => fetch(src).then(r => r.blob()), onProgress = () => {} } = {}) {
  const unique = [...new Map(files.filter(f => f?.url).map(f => [f.url, f])).values()];
  const byUrl = new Map();
  const failed = [];
  const urls = new Set();
  const dispose = () => { for (const url of urls) revokeUrl(url); urls.clear(); };
  let next = 0, completed = 0;
  const read = async file => {
    let timer;
    try {
      const pages = await Promise.race([
        Promise.resolve().then(() => load(file)),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Hết thời gian tải mặt bằng')), timeoutMs); })
      ]);
      if (!pages?.length) throw new Error('Mặt bằng không có trang');
      // The same JPEG often appears dozens of times in an IPC batch. The popup uses
      // one small shared blob URL per page instead of duplicating its base64 bytes.
      return await Promise.all(pages.map(async page => {
        if (!page.src?.startsWith('data:')) return page;
        try {
          const url = createUrl(await toBlob(page.src));
          urls.add(url);
          return { ...page, src: url };
        } catch { return page; }
      }));
    } finally { clearTimeout(timer); }
  };
  const worker = async () => {
    while (next < unique.length) {
      const file = unique[next++];
      try { byUrl.set(file.url, await read(file)); }
      catch { byUrl.set(file.url, []); failed.push(file.name || file.url); }
      onProgress(++completed, unique.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(unique.length, Math.max(1, concurrency)) }, worker));
  return { byUrl, failed, dispose };
}
