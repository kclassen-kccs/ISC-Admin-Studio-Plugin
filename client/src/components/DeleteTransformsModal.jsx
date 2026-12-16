import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ConfirmModal } from "./ui";
import { removeUnusedTransforms } from "../lib/transformUsage";

function names(items) {
  return items.map((t) => t.name).filter(Boolean).join(", ");
}

export function DeleteTransformsModal({ transforms, onClose, onDeleted }) {
  const queryClient = useQueryClient();
  const [report, setReport] = useState(null);
  const count = transforms.length;
  const titleName = count === 1 ? transforms[0]?.name : null;

  const remove = useMutation({
    mutationFn: () => removeUnusedTransforms(transforms),
    onSuccess: (result) => {
      if (result.deleted.length) {
        queryClient.invalidateQueries({ queryKey: ["transforms"] });
        for (const t of result.deleted) queryClient.invalidateQueries({ queryKey: ["transform", t.id] });
        toast.success(`Deleted ${result.deleted.length} transform${result.deleted.length === 1 ? "" : "s"}`);
        onDeleted?.(result.deleted);
      }
      if (result.blocked.length || result.failed.length) {
        setReport(result);
        return;
      }
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  if (report) {
    return (
      <ConfirmModal
        title={report.deleted.length ? "Some transforms were kept" : "Nothing was deleted"}
        message={
          report.deleted.length
            ? `Deleted ${names(report.deleted)}. The rest are still used, or are internal, so they were left in place.`
            : "These transforms are still used, or are internal, so they were left in place."
        }
        confirmLabel="Close"
        onConfirm={onClose}
        onCancel={onClose}
      >
        <div className="max-h-64 overflow-y-auto mb-4 space-y-3">
          {report.blocked.map((t) => (
            <div key={t.id}>
              <p className="text-sm font-medium text-gray-900">{t.name}</p>
              {t.reasons.map((reason) => (
                <p key={reason} className="text-xs text-gray-500">{reason}</p>
              ))}
            </div>
          ))}
          {report.failed.map((t) => (
            <div key={t.id}>
              <p className="text-sm font-medium text-gray-900">{t.name}</p>
              <p className="text-xs text-red-600">{t.error}</p>
            </div>
          ))}
        </div>
      </ConfirmModal>
    );
  }

  return (
    <ConfirmModal
      title={titleName ? `Delete "${titleName}"?` : `Delete ${count} transforms?`}
      message="This permanently deletes the transform from the tenant. It is checked first against every identity profile and every source create profile. A transform that is still used, or an internal transform, is left in place."
      confirmLabel="Delete"
      danger
      pending={remove.isPending}
      progressText="Checking identity profiles and source create profiles…"
      onConfirm={() => remove.mutate()}
      onCancel={onClose}
    />
  );
}
