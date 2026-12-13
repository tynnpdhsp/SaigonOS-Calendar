// SPDX-License-Identifier: Apache-2.0
import { type Banner, BANNER_LICENSES } from "../model/banners";

export function BannerCredit({ banner }: { banner: Banner }) {
  const license = BANNER_LICENSES[banner.license];
  return (
    <footer className="month-footer">
      Ảnh bìa:{" "}
      <a href={banner.source} target="_blank" rel="noopener noreferrer">
        {banner.subject}
      </a>{" "}
      của {banner.author} (
      <a href={license.url} target="_blank" rel="noopener noreferrer" className="nowrap">
        {license.name}
      </a>
      ), đã cắt và chỉnh màu.
    </footer>
  );
}
