// SPDX-License-Identifier: Apache-2.0
import { CheckOutlined } from "@ant-design/icons";
import { CATEGORY_COLORS } from "../model/colors";

interface Props {
  value?: string;
  onChange?: (value: string) => void;
}

export function ColorPicker({ value, onChange }: Props) {
  const choices = CATEGORY_COLORS.some((color) => color.value === value) || !value
    ? CATEGORY_COLORS
    : [...CATEGORY_COLORS, { value, name: "Màu đang dùng" }];
  return (
    <div className="color-picker" role="radiogroup" aria-label="Màu của danh mục">
      {choices.map((color) => (
        <button
          key={color.value}
          type="button"
          role="radio"
          aria-checked={color.value === value}
          aria-label={color.name}
          title={color.name}
          className={color.value === value ? "color-choice chosen" : "color-choice"}
          style={{ background: color.value }}
          onClick={() => onChange?.(color.value)}
        >
          {color.value === value && <CheckOutlined />}
        </button>
      ))}
    </div>
  );
}
