// SPDX-License-Identifier: Apache-2.0
import { FilterOutlined } from "@ant-design/icons";
import { Button, Checkbox, Popover } from "antd";
import type { Category } from "../model/types";

interface Props {
  categories: Category[];
  hidden: number[];
  compact?: boolean;
  onChange: (hidden: number[]) => void;
}

export function CategoryFilter({ categories, hidden, compact = false, onChange }: Props) {
  const off = categories.filter((category) => hidden.includes(category.id)).length;
  const label = off === 0 ? "Tất cả danh mục" : `Hiện ${categories.length - off}/${categories.length} danh mục`;
  const panel = (
    <div className="category-filter">
      {categories.map((category) => (
        <Checkbox
          key={category.id}
          checked={!hidden.includes(category.id)}
          onChange={(change) =>
            onChange(change.target.checked ? hidden.filter((id) => id !== category.id) : [...hidden, category.id])
          }
        >
          <span className="category-option">
            <span className="swatch" style={{ background: category.color }} />
            {category.name}
          </span>
        </Checkbox>
      ))}
      {off > 0 && (
        <Button size="small" onClick={() => onChange([])}>
          Hiện tất cả
        </Button>
      )}
    </div>
  );
  return (
    <Popover trigger="click" placement="bottomLeft" content={panel} arrow={false}>
      <Button icon={<FilterOutlined />} className={off > 0 ? "filtered" : undefined} aria-label={label}>
        {compact ? null : label}
      </Button>
    </Popover>
  );
}
