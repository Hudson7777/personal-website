/**
 * Static profile data (site owner info)
 * 个人简介/兴趣是站点的静态配置——修改这里然后重新部署即可更新首页和 About 页
 */

export interface Profile {
  name: string
  title: string
  bio: string
  avatar: string
  backgroundImage: string
  email: string
  location: string
  socialLinks: Array<{
    name: string
    url: string
    icon: string
  }>
}

export const profile: Profile = {
  name: '浩然',
  title: 'Fullstack Software Engineer',
  bio: '本科计算机视觉，研究生人机交互，入职后前端转数据，被动实现了全栈梦想。对AI保持持续的热情，热爱历史人文、solo旅行、摄影和研究股市。',
  avatar: '/avatar.png',
  backgroundImage: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200&h=400&fit=crop',
  email: 'haoran7.xu@gmail.com',
  location: 'Beijing, China',
  socialLinks: [
    {
      name: 'GitHub',
      url: 'https://github.com/Hudson7777',
      icon: 'github',
    },
    {
      name: 'Email',
      url: 'mailto:haoran7.xu@gmail.com',
      icon: 'email',
    },
    {
      name: 'WeChat',
      url: 'weixin://Simple4Me',
      icon: 'wechat',
    },
  ],
}

export interface Interest {
  id: string
  title: string
  description: string
  icon: string
  color: string
  slug: string
}

export const interests: Interest[] = [
  {
    id: '1',
    title: 'Articles',
    description: 'Exploring AI, investment and more',
    icon: '🤖',
    color: 'from-mist-300 to-sage-400',
    slug: 'articles',
  },
  {
    id: '2',
    title: 'Thoughts',
    description: '随手记录的片段与随想',
    icon: '💭',
    color: 'from-sage-200 to-mist-300',
    slug: 'thoughts',
  },
  {
    id: '3',
    title: 'Photography',
    description: '用镜头记录走过的地方',
    icon: '📸',
    color: 'from-lavender-200 to-apricot-300',
    slug: 'photography',
  },
]
