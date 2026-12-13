// SPDX-License-Identifier: Apache-2.0
import { DownOutlined, LogoutOutlined, SettingOutlined, UserOutlined } from "@ant-design/icons";
import { Avatar, Dropdown, type MenuProps } from "antd";
import { ACCOUNT_PAGE, ADMIN_ROLE, fullName, logout, roles, USER_ROLE, username } from "../services/auth";
import { COLORS } from "../styles/theme";

const ITEMS: MenuProps["items"] = [
  { key: "account", icon: <SettingOutlined />, label: "Tài khoản và mật khẩu" },
  { type: "divider" },
  { key: "logout", icon: <LogoutOutlined />, label: "Đăng xuất" },
];

const ROLE_NAMES: Record<string, string> = {
  [USER_ROLE]: "Người dùng",
  [ADMIN_ROLE]: "Quản trị viên",
};

function choose({ key }: { key: string }) {
  if (key === "account") {
    window.open(ACCOUNT_PAGE, "_blank", "noopener");
  } else if (key === "logout") {
    logout();
  }
}

export function AccountMenu() {
  const names = [USER_ROLE, ADMIN_ROLE].filter((role) => roles().includes(role)).map((role) => ROLE_NAMES[role]!);
  const avatar = (size: number) => (
    <Avatar size={size} icon={<UserOutlined />} style={{ flexShrink: 0, background: COLORS.primarySoft, color: COLORS.primary }} />
  );
  return (
    <Dropdown
      trigger={["click"]}
      placement="bottomRight"
      menu={{ items: ITEMS, onClick: choose }}
      popupRender={(menu) => (
        <div className="account-panel">
          <div className="account-head">
            {avatar(44)}
            <div>
              <strong>{fullName()}</strong>
              <span>{username()}</span>
            </div>
          </div>
          <dl className="account-facts">
            <dt>Vai trò</dt>
            <dd>{names.join(", ")}</dd>
          </dl>
          {menu}
        </div>
      )}
    >
      <button type="button" className="account">
        {avatar(38)}
        <span className="account-text">
          <strong>{fullName()}</strong>
          <span>{names.at(-1)}</span>
        </span>
        <DownOutlined className="account-caret" />
      </button>
    </Dropdown>
  );
}
