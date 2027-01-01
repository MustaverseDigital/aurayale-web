import '../styles/globals.css';
import '../i18n';
import { applyStoredLocale } from '../i18n';
import type { AppProps } from 'next/app';
import dynamic from 'next/dynamic';
import Head from 'next/head';
import { useEffect } from 'react';
import { ViewportRequirementsProvider } from '../context/ViewportRequirementsContext';

// Keep wallet SDKs out of the exhibition's loaded module tree.
const AccountApp = dynamic(() => import('../components/AccountApp'));
export default function App(props: AppProps) {
  useEffect(() => {
    applyStoredLocale();
    // A full document navigation also releases SDKs from a preceding account page.
    if (['/exhibition', '/playtest'].includes(props.router.pathname) && document.querySelector('script[data-aurayale-ads]'))
      window.location.replace(window.location.href);
  }, [props.router.pathname]);
  if (props.router.pathname === '/dropmatch') {
    return <props.Component {...props.pageProps} />;
  }
  return <>
    <Head>
        <title>Mustaverse Digital 邁思達數位</title>
        <meta
          name="description"
          content="Mustaverse Digital (邁思達數位科技) turns brands and characters into trading card games, with the on-chain ownership and XR layers around them."
        />
        <link rel="canonical" href="https://www.mustaversegames.xyz/" />

        {/* Open Graph */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Mustaverse Digital" />
        <meta property="og:title" content="Mustaverse Digital 邁思達數位科技" />
        <meta
          property="og:description"
          content="Mustaverse Digital (邁思達數位科技) turns brands and characters into trading card games, with the on-chain ownership and XR layers around them."
        />
        <meta property="og:url" content="https://www.mustaversegames.xyz/" />
        <meta property="og:locale" content="en_US" />
        <meta property="og:locale:alternate" content="zh_TW" />
        <meta property="og:image" content="https://www.mustaversegames.xyz/images/og-cover.png" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Mustaverse Digital — IP on cards, on-chain." />

        {/* Twitter / X */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@MustaverseLab" />
        <meta name="twitter:title" content="Mustaverse Digital 邁思達數位科技" />
        <meta
          name="twitter:description"
          content="Mustaverse Digital (邁思達數位科技) turns brands and characters into trading card games, with the on-chain ownership and XR layers around them."
        />
        <meta name="twitter:image" content="https://www.mustaversegames.xyz/images/og-cover.png" />
    </Head>
    {['/exhibition', '/playtest'].includes(props.router.pathname)
      ? <ViewportRequirementsProvider><props.Component {...props.pageProps} /></ViewportRequirementsProvider>
      : <AccountApp {...props} />}
  </>;
}
