// SPDX-License-Identifier: Apache-2.0
import { AppstoreOutlined, CalendarOutlined, ScheduleOutlined, SettingOutlined } from "@ant-design/icons";
import type { ComponentType, ReactNode } from "react";
import { Catalogs } from "../pages/Catalogs";
import { DaysOff } from "../pages/DaysOff";
import { MonthPage } from "../pages/MonthPage";
import { Settings } from "../pages/Settings";

export const BASE = "/apps/calendar/";

export interface PageProps {
  go: (path: string) => void;
  path: string;
}

export interface Route {
  path: string;
  label: string;
  icon: ReactNode;
  group: "Lịch của tôi" | "Quản trị";
  page: ComponentType<PageProps>;
  admin?: boolean;
}

const ROUTES: Route[] = [
  { path: "", label: "Lịch tháng", icon: <CalendarOutlined />, group: "Lịch của tôi", page: MonthPage },
  { path: "catalogs", label: "Danh mục", icon: <AppstoreOutlined />, group: "Lịch của tôi", page: Catalogs },
  { path: "settings", label: "Cài đặt", icon: <SettingOutlined />, group: "Lịch của tôi", page: Settings },
  { path: "days-off", label: "Lịch nghỉ lễ, tết", icon: <ScheduleOutlined />, group: "Quản trị", page: DaysOff, admin: true },
];

export function currentPath(): string {
  const path = location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) : "";
  return path.replace(/\/+$/, "");
}

export function routesFor(admin: boolean): Route[] {
  return ROUTES.filter((route) => !route.admin || admin);
}

export function findRoute(routes: Route[], path: string): Route | undefined {
  return routes.find((route) => route.path === path);
}
