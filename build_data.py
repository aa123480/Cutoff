import sys, pandas as pd, numpy as np, json, re
df = pd.read_csv(sys.argv[1] if len(sys.argv)>1 else 'data.csv', header=None, usecols=range(0,5), skiprows=4)
df.columns=['uni','code','prog','dec','avg']
df=df[df['dec'].isin(['Offer','Rejected','Waitlisted','Deferred'])].copy()
df['avg']=pd.to_numeric(df['avg'],errors='coerce')
df=df[df['avg'].between(50,100)]
for c in ['uni','prog','code']:
    df[c]=df[c].astype(str).str.replace(r'\s+',' ',regex=True).str.strip().replace('nan','')
df=df[(df.uni!='')&(df.prog!='')]
M={'UofT - SG':'U of T St. George','UTM':'U of T Mississauga','UTSc':'U of T Scarborough','UOttawa':'uOttawa','Mcgill':'McGill',
'UBC Kelowna':'UBCO','UofAlberta':'U of Alberta','UCalgary':'U of Calgary','Western - Huron':'Western (Huron)','Western - Kings':'Western (King’s)',
'Massachusetts Institute of Technology (MIT)':'MIT','Purdue University - West Lafayette':'Purdue University','Queen Mary of London':'Queen Mary University of London'}
df['uni']=df.uni.replace(M)
df['key']=df.uni+'|'+df.prog.str.lower()
out=[]
for k,g in df.groupby('key'):
    o=g[g.dec=='Offer'].avg.values; r=g[g.dec=='Rejected'].avg.values
    d=dict(u=g.uni.iloc[0],p=g.prog.mode().iloc[0],o=len(o),r=len(r),w=int((g.dec=='Waitlisted').sum()),f=int((g.dec=='Deferred').sum()))
    codes=g.code[g.code!=''].mode()
    d['c']=codes.iloc[0] if len(codes) else ''
    if len(o):
        d.update(mn=round(float(o.min()),1),p25=round(float(np.percentile(o,25)),1),med=round(float(np.median(o)),1),p75=round(float(np.percentile(o,75)),1),mx=round(float(o.max()),1))
    else: d.update(mn=0,p25=0,med=0,p75=0,mx=0)
    d['h']=np.bincount(np.clip(((o-70)//2).astype(int),0,14),minlength=15).tolist()
    d['rm']=round(float(np.median(r)),1) if len(r) else 0
    out.append(d)
meta=dict(reports=int(len(df)),programs=len(out),unis=int(df.uni.nunique()))
print(meta)
for d in out: d.pop('h',None)
open('src/data.json','w').write(json.dumps(out,separators=(',',':'),ensure_ascii=False))
