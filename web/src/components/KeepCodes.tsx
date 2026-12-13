// SPDX-License-Identifier: Apache-2.0
export function KeepCodes({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\S*[/-]\S*)/).map((part, index) =>
        index % 2 === 1 ? (
          <span key={index} className="nowrap">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}
