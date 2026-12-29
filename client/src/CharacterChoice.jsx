import CharacterSummary from './CharacterSummary'

/** 캐릭터 카드에서 한 명을 고른다. reason이 있는 캐릭터는 이유를 보여 주고 고를 수 없다 */
function CharacterChoice({ legend, characters, value, onChange }) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <ul className="characters">
        {characters.map((c) => (
          <li key={c.id} className={c.id === value ? 'selected' : c.reason ? 'unavailable' : undefined}>
            <CharacterSummary character={c}>
              <label className="pick">
                <input type="radio" name="character" checked={c.id === value} disabled={Boolean(c.reason)} onChange={() => onChange(c.id)} />
                {c.name}
              </label>
              {c.reason && <p className="reason">{c.reason}</p>}
            </CharacterSummary>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}

export default CharacterChoice
