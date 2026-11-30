"""Read-only Leaguepedia photo metadata audit; no image bytes downloaded."""
import json,time,urllib.parse,urllib.request,urllib.error,pathlib,datetime
ROOT=pathlib.Path(__file__).resolve().parent
API="https://lol.fandom.com/api.php"
def req(**params):
    url=API+"?"+urllib.parse.urlencode({"format":"json","formatversion":2,"maxlag":5,**params})
    for i in range(3):
        time.sleep(1.5)
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"NEXUS-Manager/0.4 (read-only photo audit)","Accept":"application/json"}),timeout=30) as r:
                d=json.load(r)
            if "error" in d:
                if d["error"].get("code") in ("ratelimited","maxlag"):
                    time.sleep(15*(i+1));continue
                raise RuntimeError(str(d["error"]))
            return d
        except urllib.error.HTTPError as e:
            if e.code not in (429,502,503,504):raise
            wait=e.headers.get("Retry-After","")
            time.sleep(max(15*(i+1),int(wait) if wait.isdigit() else 0))
    raise RuntimeError("API unavailable")
def sql(s):return "'"+s.replace("\\","\\\\").replace("'","''")+"'"
def main():
    queue=json.loads((ROOT/"photo-review.json").read_text(encoding="utf-8"))["missing"];out=[]
    for i in range(0,len(queue),20):
        batch=queue[i:i+20]
        try:
            d=req(action="cargoquery",tables="Players",fields="OverviewPage,ID,Image",where="OverviewPage IN ("+",".join(sql(x["id"]) for x in batch)+")",limit=100)
            profiles={x["title"]["OverviewPage"]:x["title"] for x in d.get("cargoquery",[])}
            names=sorted({x["Image"] for x in profiles.values() if x.get("Image")});info={}
            if names:
                q=req(action="query",titles="|".join("File:"+n for n in names),prop="imageinfo",iiprop="url|mime|extmetadata",iiextmetadatafilter="LicenseShortName|LicenseUrl|Artist|Credit|AttributionRequired",redirects=1).get("query",{})
                for p in q.get("pages",[]):
                    x=(p.get("imageinfo") or [{}])[0]
                    if x.get("url"):info[p["title"].removeprefix("File:")]=x
                for a in reversed(q.get("normalized",[])+q.get("redirects",[])):
                    k,v=a["from"].removeprefix("File:"),a["to"].removeprefix("File:")
                    if v in info:info[k]=info[v]
            for row in batch:
                x=info.get(profiles.get(row["id"],{}).get("Image"),{})
                out.append({**row,"candidate":x.get("descriptionurl"),"image_url":x.get("url"),"license_metadata":x.get("extmetadata",{}),"status":"manual_license_review" if x.get("url") else "not_found_exact_page"})
        except Exception as e:
            out.extend({**x,"status":"query_error","error":str(e)} for x in batch)
            out.extend({**x,"status":"not_checked"} for x in queue[i+len(batch):]);break
        print("Checked",len(out),"/",len(queue),flush=True)
    target=ROOT/"photo-review-results.json";tmp=target.with_suffix(".tmp")
    tmp.write_text(json.dumps({"checkedAt":datetime.datetime.now(datetime.timezone.utc).isoformat(),"note":"Candidates are not automatically approved.","results":out},ensure_ascii=False,indent=2),encoding="utf-8");tmp.replace(target)
if __name__=="__main__":main()
