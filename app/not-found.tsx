import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="lab-surface zone-city">
      <header className="topbar">
        <div className="brand">
          <span>S3</span>
          <div>
            INKLAB <b>墨水研究与配装实验室</b>
          </div>
        </div>
        <span className="ghost">ROUTE / 404</span>
      </header>
      <section className="workspace section-error-state not-found-state">
        <small>ROUTE NOT FOUND / 404</small>
        <h1>这个实验区不存在</h1>
        <p>地址可能已经更改；返回首页不会清除浏览器中保存的配装。</p>
        <div className="section-error-actions">
          <Link href="/">返回 INKLAB 首页</Link>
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
