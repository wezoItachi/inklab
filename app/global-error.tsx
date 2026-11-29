'use client';

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="zh-CN">
      <body>
        <main className="lab-surface zone-city">
          <header className="topbar">
            <div className="brand">
              <span>S3</span>
              <div>
                INKLAB <b>墨水研究与配装实验室</b>
              </div>
            </div>
            <span className="ghost">SYSTEM / GLOBAL RECOVERY</span>
          </header>
          <section className="workspace section-error-state" role="alert">
            <small>APPLICATION LOAD ERROR</small>
            <h1>实验室界面未能完整启动</h1>
            <p>本次错误不会自动上传；重试不会主动清除浏览器里保存的配装。</p>
            <div className="section-error-actions">
              <button
                type="button"
                onClick={() => {
                  reset();
                  window.requestAnimationFrame(() =>
                    document.getElementById('workspace-start')?.focus(),
                  );
                }}
              >
                重试启动
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => window.location.reload()}
              >
                重新载入页面
              </button>
              <a
                className="secondary"
                href="https://github.com/wezoItachi/inklab"
                target="_blank"
                rel="noreferrer"
                aria-label="查看 INKLAB 源代码（在新窗口打开）"
              >
                查看源代码
              </a>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
