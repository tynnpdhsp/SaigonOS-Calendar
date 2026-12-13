// SPDX-License-Identifier: Apache-2.0
import { App, Form, Input, Modal } from "antd";
import { useState } from "react";
import { CATEGORY_COLORS } from "../model/colors";
import type { Category } from "../model/types";
import { saveCategory } from "../services/calendar";
import { ColorPicker } from "./ColorPicker";
import { ReminderPicker } from "./ReminderPicker";

interface Props {
  category?: Category;
  onClose: () => void;
  onSaved: () => void;
}

export function CategoryForm({ category, onClose, onSaved }: Props) {
  const { message } = App.useApp();
  const [form] = Form.useForm<Omit<Category, "id">>();
  const [busy, setBusy] = useState(false);
  const color = Form.useWatch("color", form) ?? category?.color ?? CATEGORY_COLORS[0]!.value;
  const name = Form.useWatch("name", form) ?? category?.name ?? "";

  async function save(values: Omit<Category, "id">) {
    setBusy(true);
    try {
      await saveCategory(category?.id, {
        name: values.name.trim(),
        color: values.color,
        reminders: values.reminders,
        all_day_reminders: values.all_day_reminders,
      });
      message.success(category ? "Đã lưu danh mục." : "Đã thêm danh mục.");
      onSaved();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title={category ? "Sửa danh mục" : "Thêm danh mục"}
      width={600}
      okText={category ? "Lưu thay đổi" : "Thêm danh mục"}
      cancelText="Đóng"
      confirmLoading={busy}
      onOk={() => form.submit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={{
          name: category?.name ?? "",
          color: category?.color ?? CATEGORY_COLORS[0]!.value,
          reminders: category?.reminders ?? [15],
          all_day_reminders: category?.all_day_reminders ?? [],
        }}
        onFinish={save}
      >
        <Form.Item
          name="name"
          label="Tên danh mục"
          rules={[
            { required: true, whitespace: true, message: "Hãy nhập tên danh mục" },
            { max: 60, message: "Tên danh mục dài tối đa 60 ký tự" },
          ]}
        >
          <Input maxLength={60} placeholder="Ví dụ: Học tập" autoFocus />
        </Form.Item>
        <Form.Item name="color" label="Màu trên lịch">
          <ColorPicker />
        </Form.Item>
        <div className="color-sample">
          <span className="bar-sample" style={{ background: color }}>
            {name.trim() || "Sự kiện cả ngày"}
          </span>
          <span className="time-sample">
            <strong style={{ color }}>08:00</strong> Sự kiện có giờ
          </span>
        </div>
        <p className="form-section">Nhắc lịch có sẵn khi thêm sự kiện vào danh mục này</p>
        <div className="form-row two">
          <Form.Item name="reminders" label="Sự kiện có giờ">
            <ReminderPicker allDay={false} />
          </Form.Item>
          <Form.Item name="all_day_reminders" label="Sự kiện cả ngày">
            <ReminderPicker allDay />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  );
}
