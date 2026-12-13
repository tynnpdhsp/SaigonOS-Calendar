// SPDX-License-Identifier: Apache-2.0
import { DeleteOutlined, EditOutlined } from "@ant-design/icons";
import { Button, Empty, Popconfirm } from "antd";
import type { ReactNode } from "react";

interface ActionsProps {
  narrow: boolean;
  onEdit: () => void;
  children: ReactNode;
}

interface RemoveProps {
  narrow: boolean;
  title: string;
  description?: string;
  onConfirm: () => void;
}

export function RowActions({ narrow, onEdit, children }: ActionsProps) {
  return (
    <span className="row-actions">
      <Button type="link" icon={<EditOutlined />} onClick={onEdit} aria-label="Sửa" title={narrow ? "Sửa" : undefined}>
        {!narrow && "Sửa"}
      </Button>
      {children}
    </span>
  );
}

export function ConfirmRemove({ narrow, title, description, onConfirm }: RemoveProps) {
  return (
    <Popconfirm
      title={title}
      description={description}
      okText="Xóa"
      cancelText="Không xóa"
      okButtonProps={{ danger: true }}
      onConfirm={onConfirm}
    >
      <Button type="link" danger icon={<DeleteOutlined />} aria-label="Xóa" title={narrow ? "Xóa" : undefined}>
        {!narrow && "Xóa"}
      </Button>
    </Popconfirm>
  );
}

export function noRows(text: string) {
  return { emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={text} /> };
}
