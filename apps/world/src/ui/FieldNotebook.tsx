import { cite, db } from "../content";
import { useNotebook } from "../sim/notebook";

export function FieldNotebook() {
  const book = useNotebook();
  const sources = [...new Set(book.claims.flatMap(id => db.claimsById.get(id)?.evidence ?? []))].map(cite);
  function download() {
    const notes = Object.entries(book.answers).filter(([,answer]) => answer.trim()).map(([q,a]) => q+"\n"+a);
    const body = ["# Walk Nālandā · field notebook",book.argument,...notes,"## Sources consulted",
      ...sources.map(x => "- "+x.label+(x.url?" — "+x.url:"")),"## Claim records",...book.claims].join("\n\n");
    const url = URL.createObjectURL(new Blob([body],{type:"text/markdown;charset=utf-8"}));
    const link = document.createElement("a"); link.href=url;link.download="nalanda-field-notebook.md";link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  }
  return <details className="field-article"><summary>Field notebook</summary>
    <ol><li>Distinguish observation from reconstruction.</li><li>Compare two accounts of student life.</li>
      <li>Defend an interpretation of the decline with page citations.</li></ol>
    <label>Your argument<textarea value={book.argument} maxLength={1800} rows={5}
      onChange={e => book.write(e.target.value)} /></label>
    <p>{book.claims.length} claim records consulted. Open a claim’s evidence to collect its citation.</p>
    {sources.length>0 && <details><summary>Collected citations</summary><ul>{sources.map(x=><li key={x.label}>{x.label}</li>)}</ul></details>}
    <button onClick={download}>Download notebook (.md)</button>
  </details>;
}
