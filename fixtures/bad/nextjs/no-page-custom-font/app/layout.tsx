export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
