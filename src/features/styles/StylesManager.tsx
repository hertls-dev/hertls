import type { TokenLibrary } from '../../domain/types';
import type { AppCopy } from '../../i18n';
import { rgbaToHex } from '../../lib/color';
import { SectionCard } from '../../shared/ui/SectionCard';
import { StylesSetupPanel } from './StylesSetupPanel';

export function StylesManager({
  library,
  onLibraryChange,
  copy
}: {
  library: TokenLibrary;
  onLibraryChange: (library: TokenLibrary) => void;
  copy: AppCopy;
}) {
  const styleCount =
    library.styles.paint.length + library.styles.text.length + library.styles.effect.length + library.styles.grid.length;

  return (
    <SectionCard
      title={copy.styles.title}
      description={copy.styles.description}
      aside={
        <span className="count-pill">
          {styleCount} {copy.styles.count}
        </span>
      }
    >
      <StylesSetupPanel library={library} onLibraryChange={onLibraryChange} copy={copy} />

      <div className="style-grid style-grid--four">
        <div className="style-column">
          <h3>{copy.styles.paint}</h3>
          {library.styles.paint.map((style) => (
            <article className="style-item" key={style.id}>
              <span className="paint-dot" style={{ background: style.color ? rgbaToHex(style.color) : '#381e72' }} />
              <div>
                <strong>{style.name}</strong>
                <small>{style.description}</small>
              </div>
            </article>
          ))}
        </div>

        <div className="style-column">
          <h3>{copy.styles.text}</h3>
          {library.styles.text.map((style) => (
            <article className="style-item" key={style.id}>
              <span className="text-dot">T</span>
              <div>
                <strong>{style.name}</strong>
                <small>
                  {style.fontFamily} {style.fontStyle} · {style.fontSize}/{style.lineHeight}
                </small>
              </div>
            </article>
          ))}
        </div>

        <div className="style-column">
          <h3>{copy.styles.effect}</h3>
          {library.styles.effect.map((style) => (
            <article className="style-item" key={style.id}>
              <span className="effect-dot" />
              <div>
                <strong>{style.name}</strong>
                <small>
                  {style.effect.type} · radius {style.effect.radius}
                </small>
              </div>
            </article>
          ))}
        </div>

        <div className="style-column">
          <h3>{copy.styles.grid}</h3>
          {library.styles.grid.map((style) => (
            <article className="style-item" key={style.id}>
              <span className="grid-dot">#</span>
              <div>
                <strong>{style.name}</strong>
                <small>
                  {style.layoutGrid.pattern} · {style.layoutGrid.count ?? 1} tracks
                </small>
              </div>
            </article>
          ))}
        </div>
      </div>
    </SectionCard>
  );
}
