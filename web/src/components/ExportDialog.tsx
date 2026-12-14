// SPDX-License-Identifier: Apache-2.0
import { App, Checkbox, Modal } from "antd";
import { useState } from "react";
import type { Category } from "../model/types";
import { exportCalendar, saveText } from "../services/ics";

interface Props {
  categories: Category[];
  onClose: () => void;
}

export function ExportDialog({ categories, onClose }: Props) {
  const { message } = App.useApp();
  const [chosen, setChosen] = useState(categories.map((category) => category.id));
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const file = await exportCalendar(chosen, categories);
      saveText(file.name, file.text, "text/calendar;charset=utf-8");
      message.success(`Đã tạo file ${file.name}.`);
      onClose();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title="Xuất lịch"
      width={520}
      okText="Tải file .ics"
      cancelText="Đóng"
      okButtonProps={{ disabled: chosen.length === 0 }}
      confirmLoading={busy}
      onOk={() => void save()}
      onCancel={onClose}
      destroyOnHidden
    >
      <p className="dialog-text">Chọn các danh mục có sự kiện cần xuất.</p>
      <Checkbox.Group className="export-categories" value={chosen} onChange={(values) => setChosen(values)}>
        {categories.map((category) => (
          <Checkbox key={category.id} value={category.id}>
            <span className="category-option">
              <span className="swatch" style={{ background: category.color }} />
              {category.name}
            </span>
          </Checkbox>
        ))}
      </Checkbox.Group>
      <p className="dialog-note">
        Sự kiện lặp theo âm lịch được xuất thành từng sự kiện riêng, lặp hằng năm thì trong 10 năm tới, lặp hằng tháng thì trong 2 năm tới.
        File đính kèm, ảnh bìa và ghi chú cho tháng không có trong file.
      </p>
    </Modal>
  );
}
