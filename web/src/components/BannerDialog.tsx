// SPDX-License-Identifier: Apache-2.0
import { LoadingOutlined, UploadOutlined } from "@ant-design/icons";
import { App, Button, Modal, Popconfirm, Slider } from "antd";
import { useEffect, useRef, useState } from "react";
import { BASE } from "../app/routes";
import { useUploads } from "../hooks/useUploads";
import { bannerFile } from "../model/banners";
import type { CustomBanner } from "../model/types";
import { removeBanner, saveBanner } from "../services/calendar";
import { imageUrl, uploadFile } from "../services/files";
import { IMAGE_TYPES } from "../utils/files.ts";
import { coverBand, shrinkImage, type Size } from "../utils/image.ts";

interface Props {
  month: number;
  current?: CustomBanner;
  frame: number;
  onClose: () => void;
  onSaved: () => void;
}

type Stage = "reading" | "uploading" | "scanning" | "clean" | "failed";

interface Chosen {
  url?: string;
  stage: Stage;
  fileId?: string;
  error?: string;
}

const WAITING: Partial<Record<Stage, string>> = {
  reading: "Đang thu nhỏ ảnh",
  uploading: "Đang tải ảnh lên",
  scanning: "Đang quét mã độc",
};

export function BannerDialog({ month, current, frame, onClose, onSaved }: Props) {
  const { message } = App.useApp();
  const input = useRef<HTMLInputElement>(null);
  const uploaded = useUploads();
  const [saved, setSaved] = useState<string>();
  const [chosen, setChosen] = useState<Chosen>();
  const [size, setSize] = useState<Size>();
  const [focus, setFocus] = useState(current?.focus ?? 50);
  const [busy, setBusy] = useState(false);
  const shown = chosen?.url ?? (current ? saved : `${BASE}${bannerFile(month)}`);
  const own = chosen?.url !== undefined || current !== undefined;
  const band = size && coverBand(size, frame, own ? focus : 50);
  const ready = chosen ? chosen.stage === "clean" : current !== undefined && focus !== current.focus;

  useEffect(() => {
    if (current) {
      imageUrl(current.file_id).then(setSaved, (error: Error) => message.error(error.message));
    }
  }, []);

  useEffect(() => {
    const url = chosen?.url;
    return () => {
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [chosen?.url]);

  async function pick(file: File | undefined) {
    if (!file) {
      return;
    }
    if (!IMAGE_TYPES.includes(file.type)) {
      message.error("Hãy chọn ảnh JPEG, PNG hoặc WebP.");
      return;
    }
    setChosen({ stage: "reading" });
    setSize(undefined);
    try {
      const shrunk = await shrinkImage(file);
      const url = URL.createObjectURL(shrunk.blob);
      setChosen({ url, stage: "uploading" });
      setFocus(50);
      const name = `anh-bia-thang-${month}.${shrunk.type === "image/webp" ? "webp" : "jpg"}`;
      const stored = await uploadFile(shrunk.blob, name, shrunk.type, uploaded, (stage) => setChosen((old) => old && { ...old, stage }));
      setChosen((old) =>
        old && (stored.status === "clean" ? { ...old, stage: "clean", fileId: stored.id } : { ...old, stage: "failed", error: "Ảnh có mã độc nên không dùng được" }),
      );
    } catch (error) {
      setChosen((old) => ({ url: old?.url, stage: "failed", error: (error as Error).message }));
    }
  }

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await action();
      message.success(done);
      onSaved();
    } catch (error) {
      message.error((error as Error).message);
      setBusy(false);
    }
  }

  function save() {
    const fileId = chosen?.fileId ?? current?.file_id;
    if (fileId) {
      void run(() => saveBanner(month, fileId, focus), `Đã lưu ảnh bìa của tháng ${month}.`);
    }
  }

  const footer = (
    <div className="modal-actions">
      <span className="spacer" />
      <Button onClick={onClose}>Đóng</Button>
      <Button type="primary" loading={busy} disabled={!ready} onClick={save}>
        Lưu ảnh bìa
      </Button>
    </div>
  );

  return (
    <Modal open title={`Ảnh bìa tháng ${month}`} width={640} footer={footer} onCancel={onClose} destroyOnHidden>
      <div className="cover-editor">
        <div className="cover-preview">
          {shown ? (
            <div className="cover-frame">
              <img src={shown} alt="" onLoad={(event) => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} />
              {band && (
                <>
                  <div className="cover-dim" style={{ top: 0, height: `${band.top * 100}%` }} />
                  <div className="cover-band" style={{ top: `${band.top * 100}%`, height: `${band.height * 100}%` }} />
                  <div className="cover-dim" style={{ top: `${(band.top + band.height) * 100}%`, bottom: 0 }} />
                </>
              )}
            </div>
          ) : (
            <div className="cover-empty">
              <LoadingOutlined aria-hidden="true" />
            </div>
          )}
        </div>
        <Slider
          vertical
          reverse
          min={0}
          max={100}
          value={focus}
          disabled={!own}
          onChange={setFocus}
          tooltip={{ open: false }}
          marks={{ 0: "Trên", 100: "Dưới" }}
          aria-label="Phần ảnh hiện trên lịch"
          className="cover-slider"
        />
      </div>
      <p className="cover-help">
        {own ? "Kéo thanh trượt để chọn phần ảnh hiện trên lịch. Phần sáng là phần hiện ở cỡ cửa sổ này." : "Đang dùng ảnh bìa mặc định của tháng này."}
      </p>
      <div className="file-pick">
        <Button icon={<UploadOutlined />} disabled={busy} onClick={() => input.current?.click()}>
          {own ? "Chọn ảnh khác" : "Chọn ảnh từ máy"}
        </Button>
        {current && !chosen && (
          <Popconfirm
            title={`Dùng lại ảnh bìa mặc định của tháng ${month}?`}
            description="Ảnh riêng của tháng này bị xóa."
            okText="Dùng ảnh mặc định"
            cancelText="Không đổi"
            onConfirm={() => void run(() => removeBanner(month), `Đã dùng lại ảnh bìa mặc định của tháng ${month}.`)}
          >
            <Button disabled={busy}>Dùng ảnh mặc định</Button>
          </Popconfirm>
        )}
        {chosen && WAITING[chosen.stage] && (
          <span className="file-state">
            <LoadingOutlined aria-hidden="true" /> {WAITING[chosen.stage]}
          </span>
        )}
        {chosen?.error ? <span className="file-state error">{chosen.error}</span> : !chosen && <span className="muted">Ảnh JPEG, PNG hoặc WebP.</span>}
      </div>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        style={{ display: "none" }}
        onChange={(event) => {
          void pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </Modal>
  );
}
