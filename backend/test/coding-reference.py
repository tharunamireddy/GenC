"""Independent Python checks of the published Java/Python/JS task fixtures."""
import sys,json,math,collections

def shown(values):
    return ' '.join(map(str,values)) if values else 'EMPTY'
def yn(value): return 'Yes' if value else 'No'
def solve(q,s):
    key=q['group']; v=q['variant']-1; topic=q['topic']
    if topic in ['Number foundations','Decisions']:
        a,b,c=(list(map(int,s.split()))+[0,0,0])[:3]; x,y,z=sorted([a,b,c]); aa,bb,cc=abs(a),abs(b),abs(c)
        if topic=='Number foundations':
            values={
              'arithmetic':[a+b,a+b+c,a-b,a*b,a*b*c,a-b-c],
              'squares':[a*a,a**3,a*a+b*b,a*a-b*b,(a+b)**2,a*a+b*b+c*c],
              'distance':[aa,abs(a-b),abs(a-b)+abs(b-c),max(aa,bb,cc),min(aa,bb,cc),z-x],
              'geometry':[aa*bb,2*(aa+bb),4*aa,aa*bb*cc,2*(aa*bb+bb*cc+aa*cc),a*a+b*b],
              'units':[aa*60,aa*60,aa*3600,aa*3600+bb*60+cc,aa*24+bb,aa//60],
              'digits':[aa%10,(aa//10)%10,(aa//100)%10,aa//10,aa*10+bb%10,(aa//100)*100+(aa%10)*10+(aa//10)%10],
              'ordering':[shown([x,y,z]),shown([z,y,x]),y,shown([b,c,a]),shown([c,a,b]),shown([c,b,a])],
              'bounds':[max(a,0),min(a,10),min(max(a,min(b,c)),max(b,c)),max(0,a-b),max(0,b-a),min(max(a+b,-cc),cc)],
              'weighted':[2*a+b,a+2*b+3*c,3*a-2*b+c,2*(a-b)+c,a*b+c,(a+c)*(b+c)],
              'integer-division':[a//2,a//3,math.ceil(a/2),aa%3,math.ceil(aa/5),shown([aa//10,aa%10])]
            };return values[key][v]
        values={
          'signs':[a>0,a<0,a==0,a>=0,(a<0<b)or(b<0<a),(a>0 and b>0)or(a<0 and b<0)],
          'parity':[a%2==0,a%2!=0,(a+b)%2==0,(a*b)%2!=0,a%2==b%2,sum(n%2!=0 for n in [a,b,c])==1],
          'divisibility':[a%3==0,a%5==0,a%3==0 and a%5==0,a%3==0 or a%5==0,(a%3==0)!=(a%5==0),(a-b)%7==0],
          'comparisons':[a>b,a==b,a==b==c,len({a,b,c})==3,a<b<c,a>=b>=c],
          'intervals':[min(b,c)<=a<=max(b,c),min(b,c)<a<max(b,c),not min(b,c)<=a<=max(b,c),a in [b,c],aa<=10,abs(a-b)<=cc],
          'triangles':[x>0 and x+y>z,x>0 and x==y==z,x>0 and x*x+y*y==z*z,x>0 and x+y==z,x>0 and len({a,b,c})==2,x>0 and x+y>z and x*x+y*y>z*z],
          'thresholds':[a>=40,a>=40 and b>=40,a>=40 or b>=40,sum(n>0 for n in [a,b,c])==2,sum(n>=0 for n in [a,b,c])>=2,a+b+c>=100],
          'absolute-comparisons':[aa>bb,aa==bb,aa+bb<=cc,aa<=bb and aa<=cc,aa>=bb and aa>=cc,abs(a-b)==abs(b-c)],
          'digits-check':[aa<10,10<=aa<=99,aa%10==bb%10,a%10==0,(aa%10)%2==0,10<=aa<100 and aa//10==aa%10],
          'logical-rules':[a>0 and a%2==0,a<0 and a%2!=0,a==0 or b==0,(a==0)!=(b==0),a!=0 and b!=0,(a<c and b<c)or(a>c and b>c)]
        };return yn(values[key][v])
    if topic=='Loops & sequences':
        n=int(s); r=list(range(1,n+1))
        sequences={'natural':r,'even-sequence':[2*i for i in r],'odd-sequence':[2*i-1 for i in r],'squares-sequence':[i*i for i in r],'cubes-sequence':[i**3 for i in r],'triangular':[sum(range(i+1)) for i in r],'powers-two':[2**i for i in range(n)],'multiples-three':[3*i for i in r],'divisors':[i for i in r if n%i==0]}
        fib=[];a,b=0,1
        for _ in range(n):fib.append(a);a,b=b,a+b
        sequences['fibonacci']=fib;values=sequences[key]
        return [sum(values),shown(values),shown(values[::-1]),sum(values[::2])-sum(values[1::2]),sum((i+1)*x for i,x in enumerate(values)),sum(x%2==0 for x in values)][v]
    if topic=='Strings':
        counts=collections.Counter(s); vowels=set('aeiou'); half=len(s)//2; pairs=[s[i:i+2] for i in range(len(s)-1)];runs=[]
        for c in s:
            if runs and runs[-1][0]==c:runs[-1]+=c
            else:runs.append(c)
        singletons=''.join(c for c in s if counts[c]==1)
        values={
          'string-order':[s[::-1],''.join(sorted(s)),''.join(sorted(s,reverse=True)),s[1:]+s[0],s[-1]+s[:-1],s[half:]+s[:half]],
          'vowel-work':[sum(c in vowels for c in s),sum(c not in vowels for c in s),''.join(c for c in s if c in vowels)or'EMPTY',''.join(c for c in s if c not in vowels)or'EMPTY',''.join('_' if c in vowels else c for c in s),len(set(s)&vowels)],
          'letter-frequency':[len(counts),max(counts.values()),min(counts.values()),sum(n==1 for n in counts.values()),sum(n>1 for n in counts.values()),shown([counts[chr(i)] for i in range(97,123)])],
          'unique-text':[''.join(dict.fromkeys(s)),''.join(sorted(set(s))),''.join(c for i,c in enumerate(s) if c not in s[i+1:]),singletons or 'EMPTY',''.join(c for c in s if counts[c]>1)or'EMPTY',len(s)-len(counts)],
          'string-positions':[s[::2],s[1::2]or'EMPTY',s[:half]or'EMPTY',s[half:],s[1:-1]or'EMPTY',s[::3]],
          'palindromes':[yn(s==s[::-1]),yn(s[:math.ceil(len(s)/2)]==s[:math.ceil(len(s)/2)][::-1]),sum(s[i]!=s[-1-i] for i in range(half)),yn(sum(n%2 for n in counts.values())<=1),max(i for i in range(1,len(s)+1) if s[:i]==s[:i][::-1]),sum(s[i:j]==s[i:j][::-1] for i in range(len(s)) for j in range(i+1,len(s)+1))],
          'runs':[len(runs),max(map(len,runs)),''.join(r[0] for r in runs),shown(list(map(len,runs))),sum(s[i]==s[i+1] for i in range(len(s)-1)),''.join(r[0]+str(len(r)) for r in runs)],
          'letter-codes':[shown([ord(c)-96 for c in s]),sum(ord(c)-96 for c in s),''.join(chr((ord(c)-97+1)%26+97) for c in s),''.join(chr((ord(c)-97-1)%26+97) for c in s),''.join(chr(122-(ord(c)-97)) for c in s),s.upper()],
          'substring-pairs':[shown(pairs),len(set(pairs)),sum(p[0]<p[1] for p in pairs),sum(p[0]>p[1] for p in pairs),sum(p[0]in vowels and p[1]in vowels for p in pairs),sum((p[0]in vowels)!=(p[1]in vowels) for p in pairs)],
          'lexical-extremes':[min(s),max(s),singletons[:1]or'EMPTY',singletons[-1:]or'EMPTY',next((i for i,c in enumerate(s) if c in s[:i]),-1),min(counts,key=lambda c:(-counts[c],c))]
        };return values[key][v]
    nums=list(map(int,s.split()))
    if topic=='Searching':
        n,k=nums[:2];a=nums[2:]; predicates={'equal-target':lambda x:x==k,'greater-target':lambda x:x>k,'less-target':lambda x:x<k,'at-least-target':lambda x:x>=k,'at-most-target':lambda x:x<=k,'not-target':lambda x:x!=k,'same-parity-target':lambda x:x%2==k%2,'same-magnitude':lambda x:abs(x)==abs(k),'near-target':lambda x:k-2<=x<=k+2,'divisible-target':lambda x:x==0 if k==0 else x%k==0}
        positions=[i for i,x in enumerate(a) if predicates[key](x)]
        return [positions[0] if positions else -1,positions[-1] if positions else -1,len(positions),shown(positions),sum(positions),positions[-1]-positions[0] if positions else -1][v]
    n=nums[0];a=nums[1:]
    if topic=='Arrays':
        values={'all-values':a,'positive-values':[x for x in a if x>0],'negative-values':[x for x in a if x<0],'even-values':[x for x in a if x%2==0],'odd-values':[x for x in a if x%2!=0],'unique-values':list(dict.fromkeys(a)),'prefix-values':a[:math.ceil(n/2)],'suffix-values':a[n//2:],'prefix-sums':[sum(a[:i+1]) for i in range(n)],'neighbor-differences':[a[i]-a[i-1] for i in range(1,n)]}[key]
        return [sum(values),shown(values),len(values),max(values)if values else'EMPTY',min(values)if values else'EMPTY',sum(x*x for x in values)][v]
    if topic=='Stacks & queues':
        values=[]
        if key=='reverse-stack':values=a[::-1]
        else:
            for x in a:
                if key in ['stack-commands','queue-commands']:
                    if x>0:values.append(x)
                    elif x==0:values=[]
                    elif values:values.pop(-1 if key=='stack-commands' else 0)
                elif key=='adjacent-cancel':
                    if values and values[-1]==x:values.pop()
                    else:values.append(x)
                elif key=='undo-stream':
                    if x!=-1:values.append(x)
                    elif values:values.pop()
                elif key=='recent-three':values=(values+[x])[-3:]
                elif key in ['min-priority','max-priority']:
                    if x>=0:values.append(x)
                    elif values:values.remove(min(values) if key=='min-priority' else max(values))
                elif key=='monotone-stack':
                    while values and values[-1]>x:values.pop()
                    values.append(x)
                elif key=='deque-signs':values.insert(0,x) if x<0 else values.append(x)
            if key in ['min-priority','max-priority']:values.sort()
        return [shown(values),len(values),sum(values),values[0]if values else'EMPTY',values[-1]if values else'EMPTY',len(set(values))][v]
    if topic=='Applied problem solving':
        values={'token-budget':[sum(a[:i+1])for i in range(n)],'rate-window':[sum(a[max(0,i-2):i+1])for i in range(n)],'retry-backoff':[2**min(abs(x),10)for x in a],'latency-deltas':[a[i]-a[i-1]for i in range(1,n)],'deduplicate-events':list(dict.fromkeys(a)),'embedding-distance':[x*x for x in a],'capacity-planning':[math.ceil(abs(x)/5)for x in a],'priority-jobs':sorted(a,reverse=True),'redact-identifiers':[max(0,x)for x in a],'normalize-scores':[min(10,max(0,x))for x in a]}[key]
        return [shown(values),sum(values),max(values)if values else'EMPTY',min(values)if values else'EMPTY',shown([x for x in values if x!=0]),sum(x>0 for x in values)][v]
    raise AssertionError(topic)
checked=0
for q in json.load(sys.stdin):
    for case in q['samples']+q['tests']:
        actual=str(solve(q,case['input']))
        assert actual==case['output'],(q['poolId'],case['input'],actual,case['output'])
        checked+=1
print(checked)
