// SPDX-License-Identifier: Apache-2.0
import { AppstoreOutlined, CalendarOutlined, CheckSquareOutlined, RobotOutlined, ScheduleOutlined, SearchOutlined, SettingOutlined } from "@ant-design/icons";
import type { ComponentType, ReactNode } from "react";
import { AgentPage } from "../pages/AgentPage";
import { Catalogs } from "../pages/Catalogs";
import { DaysOff } from "../pages/DaysOff";
import { MonthPage } from "../pages/MonthPage";
import { SearchPage } from "../pages/SearchPage";
import { TasksPage } from "../pages/TasksPage";
import { TimelinePage } from "../pages/TimelinePage";
import { UpcomingPage } from "../pages/UpcomingPage";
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
  hidden?: boolean;
  menu?: string;
}

const ROUTES: Route[] = [
  { path: "", label: "Xem lịch", icon: <CalendarOutlined />, group: "Lịch của tôi", page: MonthPage },
  { path: "week", label: "Lịch tuần", icon: <CalendarOutlined />, group: "Lịch của tôi", page: TimelinePage, hidden: true, menu: "" },
  { path: "day", label: "Lịch ngày", icon: <CalendarOutlined />, group: "Lịch của tôi", page: TimelinePage, hidden: true, menu: "" },
  { path: "upcoming", label: "Sắp tới", icon: <CalendarOutlined />, group: "Lịch của tôi", page: UpcomingPage, hidden: true, menu: "" },
  { path: "tasks", label: "Việc cần làm", icon: <CheckSquareOutlined />, group: "Lịch của tôi", page: TasksPage },
  { path: "catalogs", label: "Danh mục", icon: <AppstoreOutlined />, group: "Lịch của tôi", page: Catalogs },
  { path: "settings", label: "Cài đặt", icon: <SettingOutlined />, group: "Lịch của tôi", page: Settings },
  { path: "search", label: "Tìm sự kiện", icon: <SearchOutlined />, group: "Lịch của tôi", page: SearchPage, hidden: true },
  { path: "days-off", label: "Lịch nghỉ lễ, tết", icon: <ScheduleOutlined />, group: "Quản trị", page: DaysOff, admin: true },
  { path: "agent", label: "Trợ lý AI", icon: <RobotOutlined />, group: "Quản trị", page: AgentPage, admin: true },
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
