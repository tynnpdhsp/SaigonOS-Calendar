// SPDX-License-Identifier: Apache-2.0
import { LockOutlined, WarningOutlined } from "@ant-design/icons";
import { Button, Result } from "antd";
import { logout, username } from "../services/auth";

interface Props {
  kind: "insecure" | "role" | "error";
  message?: string;
}

export function StartProblem({ kind, message }: Props) {
  if (kind === "insecure") {
    return (
      <Result
        className="start-problem"
        icon={<WarningOutlined />}
        title="Chưa đăng nhập được qua địa chỉ này"
        subTitle="Trình duyệt chỉ cho đăng nhập khi trang được mở bằng địa chỉ https:// hoặc bằng địa chỉ localhost. Hãy mở ứng dụng bằng địa chỉ https:// của hệ thống. Nếu hệ thống chưa có địa chỉ này, hãy báo người quản trị."
      />
    );
  }
  if (kind === "role") {
    return (
      <Result
        className="start-problem"
        icon={<LockOutlined />}
        title="Tài khoản chưa được cấp quyền dùng ứng dụng"
        subTitle={`Tài khoản ${username()} chưa có vai trò nào trong ứng dụng Quản lý lịch cá nhân. Hãy đề nghị người quản trị hệ thống cấp vai trò người dùng của ứng dụng, rồi đăng nhập lại.`}
        extra={
          <Button type="primary" onClick={logout}>
            Đăng nhập bằng tài khoản khác
          </Button>
        }
      />
    );
  }
  return (
    <Result
      className="start-problem"
      icon={<WarningOutlined />}
      title="Chưa mở được ứng dụng"
      subTitle={`${message ?? "Máy chủ chưa trả lời."} Hãy tải lại trang sau ít phút.`}
      extra={[
        <Button type="primary" onClick={() => location.reload()} key="reload">
          Tải lại trang
        </Button>,
        <Button onClick={logout} key="logout">
          Đăng xuất
        </Button>,
      ]}
    />
  );
}
