import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/**
 * The QR code that goes on the printed card. It encodes the activation link, so scanning it
 * opens `/activate` with the code already filled in — sixteen characters nobody has to read off
 * a card and type, which is where most failed activations come from.
 *
 * Rendered as SVG rather than canvas so it stays sharp at whatever size the card is printed at,
 * and asynchronously because encoding is the one part of drawing this page that is not free.
 */
export function CardQr({ url, size = 96 }: { url: string; size?: number }) {
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    QRCode.toString(url, {
      type: 'svg',
      margin: 0,
      // Medium recovers from about 15% damage. A card that has been in a wallet is not pristine,
      // and the payload is short enough that the extra redundancy costs no modules here.
      errorCorrectionLevel: 'M'
    })
      .then((markup) => {
        if (live) setSvg(markup);
      })
      .catch(() => {
        if (live) setSvg(null);
      });
    return () => {
      live = false;
    };
  }, [url]);

  if (!svg) return <span className="card-qr card-qr--pending" style={{ inlineSize: size, blockSize: size }} aria-hidden="true" />;

  return (
    <span
      className="card-qr"
      style={{ inlineSize: size, blockSize: size }}
      // The markup is generated here from a URL this page just minted, not fetched from anywhere.
      dangerouslySetInnerHTML={{ __html: svg }}
      role="img"
      aria-label={url}
    />
  );
}
