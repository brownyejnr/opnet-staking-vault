export const metadata = {
  title: 'OPNet Staking Vault | Bitcoin L1 DeFi',
  description: 'Deposit $PILL tokens into a time-locked Bitcoin L1 staking vault. Earn block-emission yield on OPNet.',
  icons: { icon: '/favicon.ico' },
  openGraph: {
    title: 'OPNet Staking Vault',
    description: 'Native DeFi composability on Bitcoin L1',
    type: 'website',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body style={{ margin: 0, padding: 0, background: '#080808' }}>
        {children}
      </body>
    </html>
  );
}
