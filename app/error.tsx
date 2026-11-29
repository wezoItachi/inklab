'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function RouteError({ reset }: { reset: () => void }) {
  return (
    <main className="lab-surface zone-city">
      <header className="topbar">
        <div className="brand">
          <span>S3</span>
          <div>
            INKLAB <b>墨水研究与配装实验室</b>
          </div>
        </div>
        <span className="ghost">SYSTEM / RECOVERY</span>
      </header>
      <section className="workspace section-error-state" role="alert">
        <AlertTriangle size={24} />
        <small>WORKSPACE LOAD ERROR</small>
        <h1>当前实验区载入失败</h1>
        <p>错误详情不会自动上传；重试不会主动清除浏览器里保存的配装。</p>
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
            <RefreshCw size={15} /> 重试载入
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => window.location.assign('/')}
          >
            返回首页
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
  );
}
