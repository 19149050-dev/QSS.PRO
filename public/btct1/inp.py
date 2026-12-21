# -*- coding: utf-8 -*-
"""So lieu nhap. main.py gan INPUT truoc khi nap calc."""
INPUT = {}


def get(k, df=None):
    v = INPUT.get(k)
    return df if v in (None, '') else v


def chon(nhom, k):
    """Thep nguoi dung tu chon (None = tu dong)."""
    v = (INPUT.get('chon') or {}).get(nhom) or {}
    v = v.get(k)
    return None if v in (None, '', []) else v


class LoiNhap(Exception):
    """Loi do so lieu nhap, hien thang cho nguoi dung."""
