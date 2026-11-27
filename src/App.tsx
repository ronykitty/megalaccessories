import { useEffect, useState } from 'react';
import { ErpAdminPortal } from './components/erp/ErpAdminPortal';
import { StorefrontPage } from './components/storefront/StorefrontPage';
import { StoreProvider, useStore } from './context/StoreContext';

function MarketingPixelsLoader() {
  const { settings } = useStore();

  useEffect(() => {
    if (!settings.gtmId) return;
    const w = window as unknown as { dataLayer?: Array<Record<string, unknown>> };
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  }, [settings.gtmId]);

  return null;
}

function RouterView() {
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [initialTrackCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('track') ?? '';
  });

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
      setPathname(to);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (pathname.startsWith('/admin')) {
    return <ErpAdminPortal onNavigateStorefront={() => navigate('/')} />;
  }

  return (
    <StorefrontPage
      initialTrackCode={initialTrackCode}
      onNavigateAdmin={() => navigate('/admin')}
    />
  );
}

export default function App() {
  return (
    <StoreProvider>
      <MarketingPixelsLoader />
      <RouterView />
    </StoreProvider>
  );
}
