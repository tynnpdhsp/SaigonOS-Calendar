// SPDX-License-Identifier: Apache-2.0
import { FileExcelOutlined, FileImageOutlined, FilePdfOutlined, FileTextOutlined, FileWordOutlined } from "@ant-design/icons";
import { fileKind } from "../utils/files.ts";

const ICONS = {
  pdf: FilePdfOutlined,
  image: FileImageOutlined,
  word: FileWordOutlined,
  excel: FileExcelOutlined,
  text: FileTextOutlined,
};

export function FileIcon({ type }: { type: string }) {
  const Icon = ICONS[fileKind(type)];
  return <Icon className="file-icon" aria-hidden="true" />;
}
