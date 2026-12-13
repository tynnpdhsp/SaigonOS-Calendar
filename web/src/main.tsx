// SPDX-License-Identifier: Apache-2.0
import { App as AntApp, ConfigProvider } from "antd";
import viVN from "antd/locale/vi_VN";
import dayjs from "dayjs";
import "dayjs/locale/vi";
import { type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { StartProblem } from "./layout/StartProblem";
import { hasAppRole, start } from "./services/auth";
import { prepare } from "./services/calendar";
import { connect } from "./services/realtime";
import "./styles/global.css";
import { theme } from "./styles/theme";

dayjs.locale("vi");
const root = createRoot(document.getElementById("root")!);

function render(content: ReactNode) {
  root.render(
    <StrictMode>
      <ConfigProvider locale={viVN} theme={theme}>
        <AntApp>{content}</AntApp>
      </ConfigProvider>
    </StrictMode>,
  );
}

async function boot() {
  if (!window.isSecureContext) {
    render(<StartProblem kind="insecure" />);
    return;
  }
  await start();
  if (!hasAppRole()) {
    render(<StartProblem kind="role" />);
    return;
  }
  await prepare();
  connect();
  render(<App />);
}

boot().catch((error: Error) => {
  render(<StartProblem kind="error" message={error.message} />);
});
