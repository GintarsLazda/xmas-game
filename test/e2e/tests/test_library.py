"""Jautājumu bibliotēka iestatījumos: tēma ar 5 jautājumiem (nejauši no 15), tukšās veidnes aizstāšana, limiti, šifrēts fails."""
import pytest
from playwright.sync_api import expect

from pages.host import HostPage
from waits import wait_until

VALUES = [100, 200, 300, 400, 500]


def test_library_topic_replaces_the_empty_template(devices):
    host = HostPage(devices.open('tv')).open(questions=False)
    host.setup.open_library()
    expect(host.setup.library_topics).to_have_count(6)
    host.shot('s_library')

    host.setup.add_from_library('Sports')

    expect(host.setup.categories).to_have_count(1)                     # tukšā veidne aizstāta
    cats = host.stored()['cats']
    assert cats[0]['name'] == 'Sports'
    assert [q[0] for q in cats[0]['qs']] == VALUES
    assert all(q[1].strip() and q[2].strip() for q in cats[0]['qs'])  # visiem ir jautājums un atbilde

    host.setup.add_from_library('Mūzika')
    expect(host.setup.categories).to_have_count(2)

    seen = host.answer_next_dialog(accept=True)
    host.setup.add_from_library('Sports')
    wait_until(lambda: seen, 'brīdinājuma logs')
    assert 'jau ir šajā raundā' in seen[0]
    expect(host.setup.categories).to_have_count(2)


@pytest.mark.parametrize('name', ['Jauna tēma', 'New category', 'Новая тема'])
def test_library_replaces_untouched_new_topic(host, name):
    """BUG-17: „+ Raunds” / „+ Tēma” tukšo „Jauna tēma” (jebkurā valodā) bibliotēka aizstāj – tukša kolonna nepaliek."""
    cats = host.stored()['cats']
    host.set_state(cats=cats + [{'name': name, 'round': 1, 'qs': [[v, '', ''] for v in VALUES]}])
    host.reload()
    host.setup.round_tabs.nth(1).click()
    host.setup.open_library()

    host.setup.add_from_library('Mūzika')

    expect(host.setup.categories).to_have_count(1)
    assert [c['name'] for c in host.stored()['cats'] if c['round'] == 1] == ['Mūzika']


def test_library_keeps_a_new_topic_that_has_questions(host):
    host.setup.add_round()
    host.setup.category(0).question_texts.first.fill('Mans jautājums')
    host.setup.open_library()

    host.setup.add_from_library('Mūzika')

    expect(host.setup.categories).to_have_count(2)


def test_new_round_then_library_leaves_no_blank_topic(host):
    host.setup.add_round()
    host.setup.open_library()

    host.setup.add_from_library('Mūzika')

    expect(host.setup.categories).to_have_count(1)


def test_library_respects_six_topics_per_round(host):
    host.setup.open_library()
    host.setup.add_from_library('Daba')                               # testu jautājumos 5 tēmas → 6.
    expect(host.setup.categories).to_have_count(6)
    seen = host.answer_next_dialog(accept=True)

    host.setup.add_from_library('Sports')

    wait_until(lambda: seen, 'brīdinājuma logs')
    assert 'ne vairāk kā 6' in seen[0]
    expect(host.setup.categories).to_have_count(6)


def test_same_topic_in_next_round_gets_other_questions(devices):
    host = HostPage(devices.open('tv')).open(questions=False)
    host.setup.open_library()
    host.setup.add_from_library('Filmas')
    host.setup.add_round()
    host.setup.add_from_library('Filmas')

    first, second = [c['qs'] for c in host.stored()['cats'] if c['name'] == 'Filmas']
    assert not {q[1] for q in first} & {q[1] for q in second}         # no 3 katrai vērtībai – vispirms neizmantotie


def test_library_answers_are_not_readable_in_the_code(host):
    source = host.setup.library_source()
    topics = host.setup.library_decoded()

    assert len(topics) == 6
    for tp in topics:
        assert set(tp['qs']) == {'lv', 'en', 'ru'}, tp['name']
        for lang, qs in tp['qs'].items():
            assert [q[0] for q in qs] == [q[0] for q in tp['qs']['lv']], (tp['name'], lang)   # tulkojumi tajā pašā secībā
            assert sorted(q[0] for q in qs) == sorted(VALUES * 3), (tp['name'], lang)
            for _, question, answer in qs:
                assert question.strip() and answer.strip()
                assert question not in source, question
                assert len(answer) < 4 or answer not in source, answer   # īsas („11”) var nejauši būt šifrētajā tekstā


def _texts(host, lang):
    return {q[1] for tp in host.setup.library_decoded() for q in tp['qs'][lang]}


def test_library_follows_the_tv_language(devices):
    """Angļu kompānija: TV angliski → bibliotēkas tēmas un jautājumi angliski."""
    host = HostPage(devices.open('tv')).open(questions=False)
    host.setup.open_library()
    host.set_language('en')                                 # bibliotēka seko TV valodai
    expect(host.setup.library_topics.filter(has_text='Music')).to_have_count(1)
    host.setup.add_from_library('Music')

    cat = host.stored()['cats'][0]
    assert cat['name'] == 'Music'
    assert {q[1] for q in cat['qs']} <= _texts(host, 'en')


def test_library_language_can_be_chosen(host):
    host.setup.open_library()
    host.setup.library_language('RU')
    host.setup.add_from_library('Природа')

    cat = host.stored()['cats'][-1]
    assert cat['name'] == 'Природа'
    assert {q[1] for q in cat['qs']} <= _texts(host, 'ru')
    host.setup.add_round()                                  # tā pati tēma citā valodā tajā pašā raundā – nē
    host.setup.library_language('RU')
    host.setup.add_from_library('Природа')
    seen = host.answer_next_dialog(accept=True)
    host.setup.library_language('LV')
    host.setup.add_from_library('Daba')
    wait_until(lambda: seen, 'brīdinājuma logs')
    assert 'jau ir šajā raundā' in seen[0]


def test_same_topic_in_other_language_gets_other_questions(devices):
    host = HostPage(devices.open('tv')).open(questions=False)
    host.setup.open_library()
    host.setup.add_from_library('Filmas')
    host.setup.add_round()
    host.setup.library_language('EN')
    host.setup.add_from_library('Movies')

    lib = next(tp for tp in host.setup.library_decoded() if tp['name']['lv'] == 'Filmas')['qs']
    first, second = [c['qs'] for c in host.stored()['cats']]
    idx = lambda qs, lang: {[q[1] for q in lib[lang]].index(q[1]) for q in qs}
    assert not idx(first, 'lv') & idx(second, 'en')         # tie paši jautājumi citā valodā neatkārtojas


def test_library_fits_a_host_phone(host):
    host.page.set_viewport_size({'width': 360, 'height': 640})
    host.setup.open_library()
    host.set_language('ru')
    expect(host.setup.library_topics.filter(has_text='Музыка')).to_be_visible()
    expect(host.page.locator('.libhead .liblang')).to_have_count(3)
    assert host.setup.horizontal_overflow() == 0


def test_duplicate_topic_message_names_the_topic_as_it_is_in_the_game(host):
    """K-12: raundā ir „Music” (EN); RU „Музыка” → paziņojumā „Music”, nevis „Музыка”."""
    host.setup.open_library()
    host.setup.add_round()
    host.setup.library_language('EN')
    host.setup.add_from_library('Music')
    seen = host.answer_next_dialog(accept=True)
    host.setup.library_language('RU')
    host.setup.add_from_library('Музыка')
    wait_until(lambda: seen, 'brīdinājuma logs')
    assert '„Music”' in seen[0], seen[0]


@pytest.mark.parametrize('lang', ['lv', 'en', 'ru'])
def test_library_language_buttons_stay_on_one_line(host, lang):
    """K-13: 320 px ekrānā LV / EN / RU pogas vienā rindā (nelūzt pa vienai)."""
    host.page.set_viewport_size({'width': 320, 'height': 640})
    host.setup.open_library()
    host.set_language(lang)
    assert host.setup.library_language_rows() == 1
    assert host.setup.horizontal_overflow() == 0
