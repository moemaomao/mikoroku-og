export const metadata = {
  title: "Mikoroku OG Service",
  description: "Open Graph image generator for mikoroku.top",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
