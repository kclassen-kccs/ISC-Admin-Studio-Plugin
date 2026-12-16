function lineClass(clickable) {
  return clickable
    ? "block w-full text-left rounded-md px-1 py-0.5 hover:bg-gray-100 text-sm"
    : "text-sm";
}

function LineBody({ item, ordered, index }) {
  return (
    <>
      {ordered && <span className="text-gray-400 mr-1">{index + 1}.</span>}
      {item.label && <span className="outline-attr">{item.label}: </span>}
      {item.text && <span className="outline-value">{item.text}</span>}
    </>
  );
}

function OutlineItems({ items, ordered = false, path = [], onEdit, onRemove }) {
  if (!items?.length) return null;
  return (
    <ul className="space-y-2">
      {items.map((item, index) => {
        const linePath = item.edit ? [...path, item.edit] : path;
        const clickable = !!(onEdit && item.edit);
        const canDescend = !!(item.edit && (Number.isInteger(item.edit.index) || item.edit.descend));
        const onlyNested = !!(item.nested && !item.label && !item.text);
        return (
          <li key={index}>
            {onlyNested ? (
              <TransformOutline
                node={item.nested}
                path={linePath}
                onEdit={canDescend ? onEdit : undefined}
                onRemove={canDescend ? onRemove : undefined}
                marker={ordered ? `${index + 1}.` : undefined}
              />
            ) : (
              <>
                {clickable ? (
                  <button type="button" onClick={() => onEdit(linePath)} className={lineClass(true)}>
                    <LineBody item={item} ordered={ordered} index={index} />
                  </button>
                ) : (
                  <div className={lineClass(false)}>
                    <LineBody item={item} ordered={ordered} index={index} />
                  </div>
                )}
                {item.nested && (
                  <div className="mt-1 ml-3 border-l border-gray-200 pl-3">
                    <TransformOutline node={item.nested} path={linePath} onEdit={canDescend ? onEdit : undefined} onRemove={canDescend ? onRemove : undefined} />
                  </div>
                )}
              </>
            )}
            {item.children?.length > 0 && (
              <div className="mt-1 ml-3 border-l border-gray-200 pl-3">
                <OutlineItems items={item.children} ordered={!!item.ordered} path={path} onEdit={onEdit} onRemove={onRemove} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function TransformOutline({ node, path = [], onEdit, onRemove, marker }) {
  if (!node) return null;
  const heading = node.name || node.title;
  const operation = node.name && node.title && node.name !== node.title ? node.title : null;
  const clickable = !!(onEdit && path.length);
  const showRemove = !!(onRemove && node.removable && path.length);
  const headingBlock = (
    <>
      {heading && (
        <p className="text-sm font-semibold outline-name">
          {marker && <span className="text-gray-400 font-normal mr-1">{marker}</span>}
          {heading}
        </p>
      )}
      {operation && <p className="text-xs font-medium outline-name mt-0.5">{operation}</p>}
    </>
  );
  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        {clickable ? (
          <button type="button" onClick={() => onEdit(path)} className="block min-w-0 flex-1 text-left rounded-md px-1 py-0.5 hover:bg-gray-100">
            {headingBlock}
          </button>
        ) : <div className="min-w-0 flex-1">{headingBlock}</div>}
        {showRemove && (
          <button type="button" onClick={() => onRemove(path)} className="text-xs font-medium text-red-600 hover:text-red-800 flex-shrink-0 mt-0.5">
            Remove
          </button>
        )}
      </div>
      {node.sentence && <p className="text-xs text-gray-500 mt-0.5 mb-2">{node.sentence}</p>}
      <OutlineItems items={node.items} path={path} onEdit={onEdit} onRemove={onRemove} />
    </div>
  );
}
