import Section from '@/components/Section'
import Container from '@/components/Container'
import SEO from '@/components/SEO'

interface Chapter {
  id: string
  title: string
  quote: string
  content: string[]
}

const chapters: Chapter[] = [
  {
    id: 'origin',
    title: '从何而来',
    quote: '此心安处是吾乡',
    content: [
      '00年生人，25届校招生，在不南不北的安徽度过了人生的前18年，然后去了特别南的香港读了本科，又去了特别北的波士顿读了研。',
      '求职时唯一不想去的城市就是北京，但谁曾想阴差阳错最终来了这。',
      'ISTP-A，从前是无可救药的P人，现在为了工作在逐渐从P向J发展。',
    ],
  },
  {
    id: 'work',
    title: '工作中的我',
    quote: '烟雨任平生',
    content: [
      '本科的时候搞计算机视觉，研究生的时候学人机交互，入职之后先做前端后做数据，被动地实现了自己全栈的梦想。',
      '变的是领域，不变的是对AI贯穿始终的热情，时至今日依然记得ChatGPT刚推出时的惊艳，以及Sonnet 3.7更新时的震撼，目前还在积极拥抱AI。',
      '目前自己的原则不算多，记得起来的有：永远记得回复同事的消息，永远不打扰休假中的同事。始终坚信工作的目的是为了更快乐地生活，当然这不意味着我在工作中不会全力以赴。',
    ],
  },
  {
    id: 'life',
    title: '生活里的我',
    quote: '诗酒趁年华',
    content: [
      '理科是工作，文科才是梦想。对历史、政治、经济、地理、诗词等各类人文社科均比较感兴趣。',
      '日常兴趣比较杂，包括但不限于：看书、电影&剧、各类游戏（即时战略、FPS、RPG、P社的、米哈游的）、体育赛事（篮球、足球、F1、UFC、NFL）、研究股市、摄影。',
      '无可救药的乐观派，被很多朋友评价为"超绝钝感力"。从本科开始变成了solo trip爱好者，非常享受一个人在陌生的城市可以随时随地为身边的小巧思驻足的感觉。',
      '从小就是博物馆重度患者。相信对一座城市最大的敬意就是探索她的每一个角落，所以上班以来基本每个周末都出门呼吸点新鲜空气。',
    ],
  },
  {
    id: 'future',
    title: '到何而去',
    quote: '千里快哉风',
    content: [
      '做一个充实的人。',
      '做一个真实的人。',
      '做一个有趣的人。',
      '做一个快乐的人。',
      '做一个在AI时代中，依然有血有肉的人。',
    ],
  },
]

export default function About() {
  return (
    <div>
      <SEO
        title="About Me"
        description="从何而来，工作中的我，生活里的我，到何而去。"
        url="/about"
        type="website"
      />

      <Section
        title="About Me"
        subtitle="一些关于我的碎片"
        padding="lg"
      >
        <Container size="sm">
          <div className="space-y-12">
            {chapters.map((chapter, index) => (
              <div
                key={chapter.id}
                className="card-base p-8 sm:p-10 reveal"
                style={{ transitionDelay: `${index * 80}ms` }}
              >
                <div className="mb-6">
                  <h2 className="text-2xl font-semibold text-foreground mb-3">
                    {chapter.title}
                  </h2>
                  <p className="text-sm italic text-muted-foreground/70 border-l-2 border-accent/40 pl-3">
                    {chapter.quote}
                  </p>
                </div>

                <div className="space-y-4">
                  {chapter.content.map((para, i) => (
                    <p key={i} className="text-base leading-relaxed text-muted-foreground">
                      {para}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Container>
      </Section>
    </div>
  )
}
