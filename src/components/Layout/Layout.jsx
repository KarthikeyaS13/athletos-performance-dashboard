import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import MobileNav from './MobileNav';
import Sidebar from './Sidebar';

const Layout = () => {
  const { pathname } = useLocation();
  const main = useRef(null);
  const previous = useRef(pathname);

  // A new page starts at the top, and keyboard and screen reader users start in its content.
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    window.scrollTo(0, 0);
    main.current.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="flex min-h-screen bg-background text-ink">
      <a href="#content" className="sr-only z-[100] rounded-lg bg-accent px-4 py-3 font-bold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main ref={main} id="content" tabIndex={-1} className="mx-auto w-full max-w-[1400px] flex-1 p-4 pb-24 focus:outline-none md:p-6">
          <Outlet />
        </main>
      </div>
      <MobileNav />
    </div>
  );
};

export default Layout;
