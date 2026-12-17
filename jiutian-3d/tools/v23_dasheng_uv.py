"""共用色图右下角：凤翎羽脉、左右虎皮裙甲和中间蔽膝。"""
from math import cos, pi


def feather(u, v, x, y, z):
    # 椭圆羽轴双面共用一幅羽纹；根端在上，末端收针。
    return 838 + 33*cos(2*pi*u), 660 + 352*v


def tiger(u, v, x, y, z):
    # 正背各占一张完整虎皮，避免整幅虎纹被摊到两侧而在正面只剩一个斑块。
    return 950 + 64*cos(2*pi*u+.5*pi), 810 - 149*v


def tabard(u, v, x, y, z):
    return 950 + 754*x, 1010 - 172*(y-.131)/.217


def paint():
    yield '''<defs>
      <linearGradient id="phoenix" x2="1" y2="0">
        <stop stop-color="#7b122f"/><stop offset=".22" stop-color="#d12530"/>
        <stop offset=".43" stop-color="#ff6436"/><stop offset=".58" stop-color="#ef392a"/>
        <stop offset=".84" stop-color="#d32732"/><stop offset="1" stop-color="#8d1431"/>
      </linearGradient>
      <linearGradient id="tiger" x2="0" y2="1">
        <stop stop-color="#80361e"/><stop offset=".31" stop-color="#d97923"/>
        <stop offset=".65" stop-color="#ffb23e"/><stop offset=".88" stop-color="#ffc660"/>
        <stop offset=".89" stop-color="#fff5d6"/><stop offset="1" stop-color="#f6dcab"/>
      </linearGradient>
      <linearGradient id="tip" x2="0" y2="1">
        <stop stop-color="#941034" stop-opacity="0"/><stop offset="1" stop-color="#8d1736"/>
      </linearGradient>
    </defs>
    <rect x="801" y="653" width="74" height="367" fill="url(#phoenix)"/>
    <path d="M836 653 H840 L838 1018Z" fill="#ffc253"/>'''
    for i, y in enumerate((685,735,788,840,891,945,992)):
        width = (16, 10, 6, 6, 5, 4, 3)[i]
        yield f'''<g fill="none" stroke-linejoin="round">
          <path d="M805 {y+16} L838 {y} L871 {y+16}" stroke="#b4321e" stroke-width="{width+3}"/>
          <path d="M805 {y+13} L838 {y-3} L871 {y+13}" stroke="#ffbc43" stroke-width="{width}"/>
          <path d="M812 {y+7} L838 {y-6} L864 {y+7}" stroke="#fff3a1" stroke-width="2.5"/>
        </g>'''
    yield '''<rect x="801" y="873" width="74" height="147" fill="url(#tip)"/>
    <rect x="880" y="654" width="140" height="166" fill="url(#tiger)"/>
    <rect x="880" y="828" width="140" height="191" fill="url(#tiger)"/>
    <path d="M880 680 L906 690 L919 683 L913 699 L880 693Z
      M934 707 Q966 697 976 683 L994 683 Q975 709 949 712Z
      M1000 710 L1020 697 V717 L997 723 L983 719Z
      M880 729 Q907 711 931 719 L915 725 L904 737Z
      M949 750 L961 740 L970 744 L989 729 L983 747 L966 756Z
      M909 769 L933 744 L929 762 L922 766 L925 770 L903 778Z
      M990 777 L1005 764 L1018 768 L1003 772Z
      M880 843 L926 867 L973 876 L956 884 L910 878 L880 861Z
      M1020 875 L989 887 L968 911 L993 906 L1020 895Z
      M880 888 L911 904 L936 902 L959 916 L925 923 L880 909Z
      M1019 912 L995 931 L968 930 L942 947 L984 946 L1019 933Z
      M880 937 L911 943 L934 956 L902 956 L880 950Z
      M991 957 L953 962 L940 974 L963 972Z" fill="#422333"/>
    <path d="M880 797 L903 786 L900 797 L935 783 L932 791 L978 783 L969 792 L1019 782 V820 H880Z
      M880 992 L917 979 L914 987 L942 980 L962 990 L979 979 L1020 986 V1018 H880Z" fill="#fff1d4"/>'''
