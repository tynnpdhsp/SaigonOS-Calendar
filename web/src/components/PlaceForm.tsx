// SPDX-License-Identifier: Apache-2.0
import { App, Form, Input, Modal } from "antd";
import { useState } from "react";
import type { Place } from "../model/types";
import { savePlace } from "../services/calendar";

interface Values {
  name: string;
  address?: string;
}

interface Props {
  place?: Place;
  onClose: () => void;
  onSaved: () => void;
}

export function PlaceForm({ place, onClose, onSaved }: Props) {
  const { message } = App.useApp();
  const [form] = Form.useForm<Values>();
  const [busy, setBusy] = useState(false);

  async function save(values: Values) {
    setBusy(true);
    try {
      await savePlace(place?.id, { name: values.name.trim(), address: values.address?.trim() || null });
      message.success(place ? "Đã lưu địa điểm." : "Đã thêm địa điểm.");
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
      title={place ? "Sửa địa điểm" : "Thêm địa điểm"}
      width={560}
      okText={place ? "Lưu thay đổi" : "Thêm địa điểm"}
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
        initialValues={{ name: place?.name ?? "", address: place?.address ?? "" }}
        onFinish={save}
      >
        <Form.Item
          name="name"
          label="Tên địa điểm"
          rules={[
            { required: true, whitespace: true, message: "Hãy nhập tên địa điểm" },
            { max: 120, message: "Tên địa điểm dài tối đa 120 ký tự" },
          ]}
        >
          <Input maxLength={120} placeholder="Ví dụ: Phòng họp tầng 3" autoFocus />
        </Form.Item>
        <Form.Item name="address" label="Địa chỉ" rules={[{ max: 300, message: "Địa chỉ dài tối đa 300 ký tự" }]}>
          <Input maxLength={300} placeholder="Không bắt buộc" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
