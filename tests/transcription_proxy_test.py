import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import tempfile
import unittest
from unittest.mock import patch
from io import BytesIO
from transcription_proxy import settings, multipart, upstream

class ProxyTests(unittest.TestCase):
    def make(self,path,text):
        path.write_text(text,encoding='utf-8')
        return path
    def test_env_config_and_model(self):
        with tempfile.TemporaryDirectory() as d:
            p=self.make(Path(d)/'.env','CRM_EXTENSION_ID='+'a'*32+'\nTRANSCRIPTION_PROVIDER=openai\nTRANSCRIPTION_MODEL=gpt-transcribe\nOPENAI_API_KEY=test\n')
            c=settings(p)
            self.assertEqual(c['origin'],'chrome-extension://'+'a'*32)
            self.assertEqual(c['model'],'gpt-transcribe')
            self.assertEqual(c['key'],'test')
            p.write_text('CRM_EXTENSION_ID=bad')
            with self.assertRaises(ValueError): settings(p)
    def test_rewrites_model_and_blocks_wrong_mime(self):
        raw=b'--q\r\nContent-Disposition: form-data; name="file"; filename="a.ogg"\r\nContent-Type: audio/ogg\r\n\r\nabc\r\n--q\r\nContent-Disposition: form-data; name="model"\r\n\r\nclient-model\r\n--q--\r\n'
        ctype,body=multipart('multipart/form-data; boundary=q',raw,'server-model')
        self.assertIn(b'server-model',body);self.assertNotIn(b'client-model',body)
        self.assertIn(b'abc',body)
        with self.assertRaises(ValueError): multipart('multipart/form-data; boundary=q',raw.replace(b'audio/ogg',b'text/html'),'m')
        class Response(BytesIO):
            pass
        class Opener:
            def open(self,req,timeout):
                assert req.get_header('Authorization')=='Bearer test'
                assert b'server-model' in req.data
                return Response(b'{"text":"ok"}')
        with patch('transcription_proxy.build_opener',return_value=Opener()):
            r=upstream({'endpoint':'https://example.test/audio','key':'test','model':'server-model'},'multipart/form-data; boundary=q',raw)
            self.assertEqual(r,{'text':'ok','model':'server-model'})
if __name__=='__main__': unittest.main()
