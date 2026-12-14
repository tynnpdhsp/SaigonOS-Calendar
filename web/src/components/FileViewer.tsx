// SPDX-License-Identifier: Apache-2.0
import { DownloadOutlined, LoadingOutlined } from "@ant-design/icons";
import { Button, Modal } from "antd";
import { useEffect, useState } from "react";
import type { Attachment } from "../model/types";
import { fileBlob } from "../services/files";
import { readText, viewKind } from "../utils/files.ts";

interface Props {
  file: Attachment;
  onDownload: () => void;
  onClose: () => void;
}

interface Shown {
  url?: string;
  text?: string;
  cut?: boolean;
}

export function FileViewer({ file, onDownload, onClose }: Props) {
  const image = viewKind(file.type) === "image";
  const [shown, setShown] = useState<Shown>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let alive = true;
    let url: string | undefined;
    fileBlob(file.file_id)
      .then(async (blob) => {
        if (image) {
          url = URL.createObjectURL(blob);
          return { url };
        }
        return readText(await blob.arrayBuffer());
      })
      .then(
        (value) => alive && setShown(value),
        (failure: Error) => alive && setError(failure.message),
      );
    return () => {
      alive = false;
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [file.file_id]);

  const footer = (
    <div className="modal-actions">
      <span className="spacer" />
      <Button onClick={onClose}>Đóng</Button>
      <Button type="primary" icon={<DownloadOutlined />} onClick={onDownload}>
        Tải về
      </Button>
    </div>
  );

  return (
    <Modal
      open
      title={file.name}
      width={image ? 960 : 760}
      footer={footer}
      onCancel={onClose}
      destroyOnHidden
      style={{ top: 24 }}
      styles={{ body: { maxHeight: "calc(100vh - 168px)", overflowY: "auto" } }}
    >
      {error ? (
        <p className="file-state error">{error}</p>
      ) : !shown ? (
        <div className="viewer-wait">
          <LoadingOutlined aria-hidden="true" /> Đang mở file
        </div>
      ) : shown.url ? (
        <img className="viewer-image" src={shown.url} alt={file.name} />
      ) : (
        <>
          {shown.cut && <p className="form-note">File dài nên chỉ hiện phần đầu. Hãy tải về để xem đủ.</p>}
          <pre className="viewer-text">{shown.text}</pre>
        </>
      )}
    </Modal>
  );
}
