"""Precompute English text side of CLIP once, keeping the text model off users' devices."""
from pathlib import Path
import json
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

names = {
    "bomber":"a short bomber jacket", "cream":"a knitted sweater or pullover",
    "loafers":"a pair of leather loafers or dress shoes", "trousers":"a pair of formal tailored trousers",
    "denim":"a denim jacket", "oxford":"a button down shirt with a collar",
    "sneakers":"a pair of casual sneakers", "jeans":"a pair of denim jeans",
    "blazer":"a tailored suit jacket or blazer", "tank":"a sleeveless tank top",
    "boots":"a pair of boots", "skirt":"a skirt", "wrap":"a dress",
    "ruby":"a summer dress", "flats":"a pair of women's flats or high heels",
    "bag":"a handbag or purse", "coat":"a long winter coat",
    "hoodie":"a hooded sweatshirt", "trainers":"a pair of running shoes",
    "sweats":"a pair of sweatpants or joggers", "raincoat":"a waterproof rain jacket",
    "tee":"a plain short sleeve t-shirt", "sandals":"a pair of summer sandals",
    "shorts":"a pair of shorts", "puffer":"a puffy down jacket",
    "navy":"a long sleeve turtleneck top", "scarf":"a scarf", "socks":"socks",
    "stripe":"a long sleeve striped shirt", "cardigan":"a knitted cardigan",
    "cap":"a baseball cap", "chinos":"a pair of chinos",
    "unknown":"something other than clothing", "person":"a person wearing an outfit",
    "room":"a room or furniture", "pattern":"a close up of fabric"
}
t=Tokenizer.from_file('.local/tokenizer.json')
sess=ort.InferenceSession('.local/clip-text.onnx')
t.enable_padding(pad_id=49407, pad_token='<|endoftext|>')
ids=[i.ids for i in t.encode_batch([fmt.format(item) for item in names.values() for fmt in
    ('a photo of {}.', 'a product image of {}.', 'a flat lay of {} on a white background.')])]
vectors=sess.run(None,{'input_ids':np.array(ids, dtype=np.int64)})[0]
vectors/=np.linalg.norm(vectors,axis=1,keepdims=True)
vectors=vectors.reshape(len(names),3,-1).mean(axis=1)
vectors/=np.linalg.norm(vectors,axis=1,keepdims=True)
Path('public/models/labels.json').write_text(json.dumps(dict(zip(names,(vectors*10000).round().astype(int).tolist())),separators=(',',':')))
print('Labels:',len(vectors))
