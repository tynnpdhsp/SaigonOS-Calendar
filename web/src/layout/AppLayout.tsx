// SPDX-License-Identifier: Apache-2.0
import { CloseOutlined, MenuOutlined, MessageOutlined, SearchOutlined } from "@ant-design/icons";
import { Button, Grid, Input, Layout, Menu, type MenuProps } from "antd";
import { type ReactNode, useEffect, useState } from "react";
import { BASE, type Route } from "../app/routes";
import { AssistantDrawer } from "../components/AssistantDrawer";
import { useAgent } from "../hooks/useAgent";
import { longDate, todayKey } from "../utils/dates.ts";
import { lunarLong, lunarOf } from "../utils/lunarText.ts";
import { AccountMenu } from "./AccountMenu";
import { NotificationBell } from "./NotificationBell";

interface Props {
  routes: Route[];
  active: string;
  go: (path: string) => void;
  children: ReactNode;
}

function menuItems(all: Route[]): MenuProps["items"] {
  const routes = all.filter((route) => !route.hidden);
  const groups = [...new Set(routes.map((route) => route.group))];
  return groups.map((group) => ({
    type: "group" as const,
    label: group,
    children: routes
      .filter((route) => route.group === group)
      .map((route) => ({ key: route.path, icon: route.icon, label: route.label })),
  }));
}

export function AppLayout({ routes, active, go, children }: Props) {
  const screens = Grid.useBreakpoint();
  const narrow = screens.lg === false;
  const [collapsed, setCollapsed] = useState(false);
  const [asking, setAsking] = useState(false);
  const agent = useAgent();
  useEffect(() => setCollapsed(narrow), [narrow]);
  const today = todayKey();

  function open(path: string) {
    go(path);
    if (narrow) {
      setCollapsed(true);
    }
  }

  return (
    <Layout className="shell">
      <Layout.Sider
        className="sider"
        theme="light"
        width={narrow ? 248 : 208}
        collapsedWidth={narrow ? 0 : 76}
        collapsible
        trigger={narrow ? null : undefined}
        collapsed={collapsed}
        onCollapse={setCollapsed}
        style={narrow ? { position: "fixed", zIndex: 20, height: "100vh" } : undefined}
      >
        <div className="brand">
          <img src={`${BASE}logo.svg`} alt="SaigonOS" />
          {!collapsed && <strong className="brand-name">Lịch cá nhân</strong>}
          {narrow && !collapsed && (
            <Button
              type="text"
              className="brand-close"
              icon={<CloseOutlined />}
              onClick={() => setCollapsed(true)}
              aria-label="Đóng menu"
            />
          )}
        </div>
        <Menu mode="inline" selectedKeys={[active]} items={menuItems(routes)} onClick={({ key }) => open(key)} />
      </Layout.Sider>
      <Layout className="main">
        <Layout.Header className="topbar">
          {narrow && (
            <Button type="text" size="large" icon={<MenuOutlined />} onClick={() => setCollapsed(false)} aria-label="Mở menu" />
          )}
          <span className="today">
            <span>{longDate(today)}</span>
            <span className="today-lunar">{lunarLong(lunarOf(today))} âm lịch</span>
          </span>
          <span className="spacer" />
          {active !== "search" &&
            (narrow ? (
              <Button type="text" size="large" icon={<SearchOutlined />} onClick={() => open("search")} aria-label="Tìm kiếm" />
            ) : (
              <Input.Search
                className="top-search"
                placeholder="Tìm sự kiện, việc"
                allowClear
                maxLength={200}
                onSearch={(value) => value.trim() && open(`search?q=${encodeURIComponent(value.trim())}`)}
              />
            ))}
          {agent?.ready && (
            <Button type="text" size="large" icon={<MessageOutlined />} onClick={() => setAsking(true)} aria-label="Mở trợ lý">
              {!narrow && "Trợ lý"}
            </Button>
          )}
          <NotificationBell go={open} />
          <AccountMenu />
        </Layout.Header>
        <Layout.Content className="content">{children}</Layout.Content>
      </Layout>
      {narrow && !collapsed && <div className="sider-mask" onClick={() => setCollapsed(true)} aria-hidden="true" />}
      {agent?.ready && <AssistantDrawer open={asking} settings={agent.settings} onClose={() => setAsking(false)} />}
    </Layout>
  );
}
