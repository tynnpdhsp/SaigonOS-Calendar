// SPDX-License-Identifier: Apache-2.0
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { BANNER_LICENSES, bannerFile, BANNERS } from "../web/src/model/banners.ts";

const OUTPUT = "DEPENDENCIES.md";
const BANNER_FOLDER = "web/public/banners";
const TAG = ["SPDX", "License", "Identifier"].join("-");
const LIBRARY_LICENSES = ["0BSD", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "MIT"];
const TOOL_LICENSES = [...LIBRARY_LICENSES, "CC-BY-SA-4.0", "CC0-1.0", "GPL-3.0-or-later", "MPL-2.0"];
const DESCRIPTIONS: Record<string, string> = {
  "@ant-design/icons": "Biểu tượng dạng nét của Ant Design",
  "@types/node": "Khai báo kiểu cho các API của Node.js",
  "@types/pg": "Khai báo kiểu cho thư viện pg",
  "@types/react": "Khai báo kiểu cho React",
  "@types/react-dom": "Khai báo kiểu cho React DOM",
  "@vitejs/plugin-react": "Plugin của Vite để build mã React",
  antd: "Thành phần giao diện như bảng, form, menu và hộp thoại",
  centrifuge: "Kết nối Centrifugo để nhận thông báo tức thời",
  dayjs: "Định dạng ngày giờ theo tiếng Việt cho các thành phần của Ant Design",
  "keycloak-js": "Đăng nhập bằng Keycloak theo luồng Authorization Code với PKCE",
  "lucide-react": "Biểu tượng cái não của nút suy nghĩ trong khung Trợ lý, vì Ant Design không có biểu tượng này",
  "pdfjs-dist": "Đọc chữ và vẽ trang của file PDF giấy mời ngay trong trình duyệt",
  pg: "Kết nối PostgreSQL trong unit test của các file SQL",
  react: "Thư viện dựng giao diện",
  "react-dom": "Hiển thị giao diện React trong trình duyệt",
  typescript: "Kiểm tra kiểu của mã TypeScript",
  vite: "Build giao diện ra thư mục ui",
};

const PIP_TOOLS = [
  {
    name: "reuse",
    version: "6.3.0",
    license: "Apache-2.0 AND CC0-1.0 AND CC-BY-SA-4.0 AND GPL-3.0-or-later",
    description: "Kiểm tra thông tin giấy phép của mọi file",
    pinnedIn: [".github/workflows/ci.yml", "CONTRIBUTING.md"],
  },
];

interface LockEntry {
  version?: string;
  license?: string;
  dev?: boolean;
  devOptional?: boolean;
}

interface Row {
  name: string;
  version: string;
  license: string;
  description: string;
  source?: string;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function allowed(expression: string, licenses: string[]): boolean {
  const plain = expression.replace(/[()]/g, "");
  if (plain.includes(" AND ")) {
    return plain.split(" AND ").every((part) => licenses.includes(part.trim()));
  }
  return plain.split(" OR ").some((part) => licenses.includes(part.trim()));
}

function list(items: string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} và ${items.at(-1)}`;
}

function table(header: string, rows: Row[]): string {
  const lines = [`| ${header} | Phiên bản | Giấy phép | Mô tả | Nguồn |`, "|---|---|---|---|---|"];
  const sorted = [...rows].sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
  for (const row of sorted) {
    const source = row.source ?? `https://www.npmjs.com/package/${row.name}/v/${row.version}`;
    lines.push(`| ${row.name} | ${row.version} | ${row.license} | ${row.description} | ${source} |`);
  }
  return lines.join("\n");
}

const manifest = readJson<{ dependencies?: Record<string, string>; devDependencies?: Record<string, string> }>(
  "package.json",
);
const lock = readJson<{ packages: Record<string, LockEntry> }>("package-lock.json");
const direct = new Set([...Object.keys(manifest.dependencies ?? {}), ...Object.keys(manifest.devDependencies ?? {})]);
const errors: string[] = [];
const libraries: Row[] = [];
const tools: Row[] = [];

for (const [path, entry] of Object.entries(lock.packages)) {
  if (!path) {
    continue;
  }
  const name = path.slice(path.lastIndexOf("node_modules/") + "node_modules/".length);
  const version = entry.version ?? "";
  const license = entry.license ?? "";
  const dev = entry.dev === true || entry.devOptional === true;
  if (!allowed(license, dev ? TOOL_LICENSES : LIBRARY_LICENSES)) {
    errors.push(`Gói ${name} ${version} dùng giấy phép "${license || "không ghi"}" chưa được cho phép.`);
  }
  const isDirect = direct.has(name) && path === `node_modules/${name}`;
  const description = isDirect ? DESCRIPTIONS[name] : "Phụ thuộc gián tiếp";
  if (description === undefined) {
    errors.push(`Gói ${name} chưa có mô tả trong scripts/dependencies.ts.`);
  }
  const row = { name, version, license, description: description ?? "" };
  if (!dev) {
    const same = libraries.find((other) => other.name === name && other.version === version);
    if (!same) {
      libraries.push(row);
    } else if (isDirect) {
      same.description = row.description;
    }
  } else if (isDirect) {
    tools.push(row);
  }
}

for (const tool of PIP_TOOLS) {
  if (!allowed(tool.license, TOOL_LICENSES)) {
    errors.push(`Công cụ ${tool.name} ${tool.version} dùng giấy phép "${tool.license}" chưa được cho phép.`);
  }
  for (const file of tool.pinnedIn) {
    if (!readFileSync(file, "utf8").includes(`${tool.name}==${tool.version}`)) {
      errors.push(`${file} không cài ${tool.name}==${tool.version} như trong scripts/dependencies.ts.`);
    }
  }
  const { name, version, license, description } = tool;
  tools.push({ name, version, license, description, source: `https://pypi.org/project/${name}/${version}/` });
}

const listed = new Set(BANNERS.map((banner) => bannerFile(banner.month).split("/")[1]));
for (const banner of BANNERS) {
  if (!existsSync(`web/public/${bannerFile(banner.month)}`)) {
    errors.push(`Thiếu file ảnh bìa web/public/${bannerFile(banner.month)}.`);
  }
}
for (const file of existsSync(BANNER_FOLDER) ? readdirSync(BANNER_FOLDER) : []) {
  if (!listed.has(file)) {
    errors.push(`Ảnh ${BANNER_FOLDER}/${file} chưa có tác giả và giấy phép trong web/src/model/banners.ts.`);
  }
}
const images = [
  "| Hình | Giấy phép | Tác giả | Mô tả | Nguồn |",
  "|---|---|---|---|---|",
  ...BANNERS.map(
    (banner) =>
      `| ${bannerFile(banner.month).split("/")[1]} | ${banner.license} | ${banner.author} | Ảnh bìa tháng ${banner.month}: ${banner.subject} | ${banner.source} |`,
  ),
].join("\n");
const imageLicenses = list(Object.keys(BANNER_LICENSES));

const extra = TOOL_LICENSES.filter((license) => !LIBRARY_LICENSES.includes(license));
const toolRule =
  extra.length > 0
    ? `Công cụ phát triển được dùng thêm ${list(extra)}. Các công cụ này không được phân phối cùng ứng dụng nên không ảnh hưởng đến giấy phép Apache-2.0 của ứng dụng.`
    : "Công cụ phát triển cũng chỉ được dùng các giấy phép này.";
const text = `<!-- ${TAG}: Apache-2.0 -->
# Thư viện và gói phụ thuộc

File này liệt kê các thư viện và công cụ mà ứng dụng sử dụng. Mỗi dòng ghi phiên bản, giấy phép, mô tả và nguồn. File do lệnh \`npm run deps\` tạo ra từ \`package.json\` và \`package-lock.json\`. Không sửa trực tiếp file này.

Ứng dụng chạy trên [SaigonOS](https://github.com/tynnpdhsp/SaigonOS), một dự án dùng giấy phép Apache-2.0. Ứng dụng không đóng gói phần mềm nào của SaigonOS.

## Thư viện đi kèm ứng dụng

${
  libraries.length > 0
    ? `Các thư viện này được npm tải về và đóng gói vào giao diện khi build trên máy cài đặt, không nằm trong file release. Danh sách được lấy từ \`package-lock.json\`, kể cả phụ thuộc gián tiếp.\n\n${table("Thư viện", libraries)}`
    : "Ứng dụng chưa dùng thư viện nào."
}

## Công cụ phát triển

Các công cụ này chỉ dùng khi phát triển và khi chạy CI. Chúng không được cài đặt cùng ứng dụng. Bảng liệt kê công cụ khai báo trực tiếp trong \`package.json\` và công cụ ${list(PIP_TOOLS.map((tool) => `\`${tool.name}\``))} được cài bằng pip. Phụ thuộc gián tiếp của các công cụ npm nằm trong \`package-lock.json\`.

${table("Công cụ", tools)}

## Hình ảnh

Ảnh bìa mặc định của 12 tháng nằm trong thư mục \`${BANNER_FOLDER}\`. Ảnh được lấy từ Wikimedia Commons, cắt theo tỷ lệ 5:2, thu nhỏ còn 1600 × 640 px, giảm độ bão hòa màu 12% rồi chuyển sang WebP. Tác giả và giấy phép của từng ảnh được khai trong \`REUSE.toml\` và trong file [web/src/model/banners.ts](web/src/model/banners.ts).

${images}

## Quy tắc về giấy phép

- Mỗi thư viện, công cụ và hình ảnh giữ nguyên giấy phép gốc.
- Thư viện đi kèm ứng dụng chỉ được dùng các giấy phép ${list(LIBRARY_LICENSES)}.
- ${toolRule}
- Hình ảnh lấy từ nơi khác chỉ được dùng ${imageLicenses}. Ảnh theo CC-BY-4.0 được ghi tên tác giả, giấy phép và nguồn ngay trên giao diện.
- Lệnh \`npm run deps -- --check\` báo lỗi khi gặp giấy phép khác, khi thư viện khai báo trực tiếp chưa có mô tả, khi ảnh bìa chưa có tác giả và giấy phép hoặc khi file này lệch với lock file. Lệnh cũng báo lỗi khi CI hoặc CONTRIBUTING.md cài ${list(PIP_TOOLS.map((tool) => `\`${tool.name}\``))} khác phiên bản trong bảng.
- Khi build, Vite ghi giấy phép của mọi thư viện được đóng gói vào file \`ui/licenses.md\`. Bộ giải mã ảnh của pdf.js được chép vào thư mục \`ui/pdfjs\` cùng file giấy phép của chúng.
- Giao diện không đóng gói phông chữ. Chữ hiện bằng phông có sẵn của hệ điều hành.
- Ảnh chụp màn hình trong tài liệu do dự án tự chụp và dùng giấy phép Apache-2.0. Ảnh chụp chỉ có ảnh bìa theo CC0-1.0 hoặc CC-PDM-1.0.
- Giấy mời mẫu, file lịch mẫu và các file dùng trong test do dự án tự soạn, dùng giấy phép Apache-2.0.
- Danh mục ngày lễ và lịch nghỉ lấy từ văn bản quy phạm pháp luật và văn bản hành chính. Theo khoản 2 Điều 15 Luật Sở hữu trí tuệ, các văn bản này không thuộc đối tượng bảo hộ quyền tác giả.
- Ứng dụng không sao chép và không sửa mã nguồn của dự án khác.
`;

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(OUTPUT, "utf8");
  } catch {
    current = "";
  }
  if (current !== text) {
    console.error(`${OUTPUT} lệch với lock file. Chạy npm run deps rồi commit lại.`);
    process.exit(1);
  }
  console.log(`${OUTPUT} khớp với lock file.`);
} else {
  writeFileSync(OUTPUT, text);
  console.log(`Đã tạo ${OUTPUT}.`);
}
