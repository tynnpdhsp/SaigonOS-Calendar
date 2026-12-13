// SPDX-License-Identifier: Apache-2.0
import { App, Form, Input, Modal } from "antd";
import { useState } from "react";
import { saveMonthNote } from "../services/calendar";
import { dayKey } from "../utils/dates.ts";

interface Props {
  year: number;
  month: number;
  content: string | undefined;
  onClose: () => void;
  onSaved: () => void;
}

export function NoteForm({ year, month, content, onClose, onSaved }: Props) {
  const { message } = App.useApp();
  const [form] = Form.useForm<{ content: string }>();
  const [busy, setBusy] = useState(false);

  async function save({ content: text }: { content?: string }) {
    setBusy(true);
    try {
      await saveMonthNote(dayKey(year, month, 1), text?.trim() ?? "");
      message.success(text?.trim() ? "Đã lưu ghi chú cho tháng." : "Đã xóa ghi chú cho tháng.");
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
      title={`Ghi chú cho tháng ${month} năm ${year}`}
      width={600}
      okText="Lưu ghi chú"
      cancelText="Đóng"
      confirmLoading={busy}
      onOk={() => form.submit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" requiredMark={false} initialValues={{ content: content ?? "" }} onFinish={save}>
        <Form.Item
          name="content"
          extra="Để trống rồi lưu thì ghi chú cho tháng được xóa."
          rules={[{ max: 2000, message: "Ghi chú dài tối đa 2000 ký tự" }]}
        >
          <Input.TextArea autoSize={{ minRows: 6, maxRows: 14 }} maxLength={2000} showCount autoFocus />
        </Form.Item>
      </Form>
    </Modal>
  );
}
