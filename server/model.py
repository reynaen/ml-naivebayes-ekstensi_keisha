"""Layer 1: Multinomial Naive Bayes atas potongan karakter (n-gram) URL."""
import re

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline


def normalize(url):
    """Skema, 'www.', dan fragment dibuang agar model tidak sekadar menghafalnya."""
    url = url.strip().split("#")[0]
    url = re.sub(r"^[a-z]+://", "", url, flags=re.I)
    return re.sub(r"^www\.", "", url, flags=re.I).rstrip("/").lower()


def build():
    return Pipeline([
        ("tfidf", TfidfVectorizer(preprocessor=normalize, analyzer="char", ngram_range=(3, 5),
                                  min_df=2, sublinear_tf=True)),
        ("nb", MultinomialNB(alpha=0.1)),
    ])


def clues(pipeline, url, top=5):
    """Potongan URL yang paling mendorong model ke arah phishing."""
    vec, nb = pipeline["tfidf"], pipeline["nb"]
    row = vec.transform([url])
    weight = nb.feature_log_prob_[1] - nb.feature_log_prob_[0]
    names = vec.get_feature_names_out()
    scored = sorted(((row[0, i] * weight[i], names[i]) for i in row.indices), reverse=True)
    picked = []
    for score, gram in scored:
        if score > 0 and not any(gram in p or p in gram for p in picked):
            picked.append(gram)
        if len(picked) == top:
            break
    return picked
