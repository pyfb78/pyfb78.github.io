---
title: Batch-Size Scaling from the Stochastic Scalar RMSProp Central Flow
date: 2026-12-10
tags: [Optimization, Scaling laws]
blurb: &summary When we train the same model with a larger batch, how should we change the learning rate and moving average? We study this question for scalar RMSProp and test how closely we can match the loss curves and the paths the weights take through training.
description: *summary
---

*Pavan Yeddanapudi · MIT 18.S995 final project, Fall 2026*

## tl;dr

In this blog post, we explore how to change the batch size of a training run while keeping the average trajectory of the weights the same. We study this question for scalar RMSProp, which keeps a single moving average of the squared gradient norm. By looking at how much of this average comes from sampling noise, we derive a learning rate scaling rule $\eta(B)\propto\sqrt{B(B+B_*)}$ that interpolates between square-root and linear scaling. We then ask how well this predicts what we see in practice. In Gaussian regression, the average loss curves are almost indistinguishable across a $64\times$ range of batch sizes. On handwritten digits, we see the weights take noticeably different paths even when the losses line up closely. Finally, when we reestimate the crossover $B_*$ throughout a TinyStories reference run, we get closer to its training and validation loss curves than square-root scaling does at all four batch sizes we test.

## Introduction

When we increase the batch size, how should we change the learning rate and the moving average parameters of our optimizer? A lot of the answer depends on what we’d like to keep the same between the two runs. For instance, in one of our experiments we train a model on 131,072 examples. At a batch size of 8 we make 16,384 updates to the model, whereas at a batch size of 512 we only make 256. If we were to plot the two losses as a function of the number of updates, one of the runs would be over before we were even 2% of the way through the other.

Suppose we’ve already tuned the hyperparameters for the first run and want to reproduce it with the second. We’d like to be able to stop both models at any point after they’ve seen the same number of examples and find their weights in roughly the same place. This is the idea behind **batch-size invariance** [[1]](https://arxiv.org/abs/2110.00641), [[2]](https://arxiv.org/abs/2402.18824). If the second model were to learn much faster and end up with a lower loss, we might be pretty happy with the model, but we’d still have to explain why our prediction for its trajectory was off.

For stochastic gradient descent (SGD), a natural first guess is to multiply the learning rate by the same factor by which we increase the batch size [[3]](https://arxiv.org/abs/1706.02677). If the gradient barely changes over 64 updates, taking one step that’s 64 times as large should get us roughly to the same place. What makes this a little more interesting for RMSProp is that the gradient shows up twice in the update. We use it to decide which direction to move in, and we use its squared norm to decide how far to move. Averaging 64 gradients before squaring them can give us a very different answer from squaring each gradient and averaging the results.

There’s an analogous issue with averaging over *time*. Suppose the weights oscillate back and forth across a minimum. The gradient at their average position might be zero, even though the optimizer sees a fairly large gradient at every step. Cohen et al. [[4]](https://arxiv.org/abs/2410.24206) study the average motion of these oscillating weights using what they call a **central flow**. We were curious what would happen if we took this perspective on RMSProp and accounted for the fact that at each step we’re also sampling a new minibatch.

Our main result is that, under the assumptions we describe below, going from a batch size of $B_0$ to $B=\kappa B_0$ gives us the following learning rate and exponential moving average (EMA) coefficient.

$$
\begin{aligned}
\eta_B &= \eta_{B_0}\sqrt{\frac{B(B+B_*)}{B_0(B_0+B_*)}},\\
\beta_B &= \frac{\beta_{B_0}}{\beta_{B_0}+\kappa(1-\beta_{B_0})}.
\end{aligned}
$$

The interesting quantity here is $B_*$. It tells us when the two contributions to the second moment of the minibatch gradient are equally large. We’ll see how to compute it, what we have to assume for the two central flows to agree, and how much of this agreement we actually see when we train the models.

## Related work

**Batch-size scaling and gradient noise.** Two results that motivated this project were the square-root scaling rules for adaptive optimizers obtained by Granziol et al. [[5]](https://www.jmlr.org/papers/v23/20-1258.html) using random matrix theory and by Malladi et al. [[6]](https://arxiv.org/abs/2205.10287) using stochastic differential equations (SDEs). In the latter analysis, increasing the batch size by a factor of $\kappa$ gives us $\eta_B=\sqrt{\kappa}\,\eta_{B_0}$ and, to first order, $1-\beta_B\simeq\kappa(1-\beta_{B_0})$. We recover this behavior when sampling noise accounts for most of the second moment. We’re asking about the time-averaged motion of the weights here, so the guarantees we get are different from the weak approximation guarantees of the SDE analysis.

McCandlish et al. [[7]](https://arxiv.org/abs/1812.06162) use a particularly simple statistic to predict roughly how large a batch we can use before we start seeing diminishing returns from parallelism. They divide the sum of the variances of the individual gradient coordinates by the squared norm of the mean gradient. We end up with this same **gradient noise scale** when the weights fluctuate very little. In our case it tells us how RMSProp normalizes its updates. Finding the learning rate that minimizes the loss for a given budget is a separate question. In fact, Li et al. [[8]](https://arxiv.org/abs/2405.14578) find that for Adam-style optimizers the optimal learning rate can actually decrease as we continue increasing the batch size.

**Batch-size invariance and adaptive optimizers.** Wang and Aitchison [[2]](https://arxiv.org/abs/2402.18824) address the issue of squaring an averaged gradient by changing what Adam averages. They compute squared gradients on smaller microbatches and then average those squares. This lets them use linear scaling for sufficiently small updates. We keep the scalar RMSProp update as is and ask how much we need to change the learning rate to account for the change in its denominator. There’s also the question of how far back the optimizer remembers gradients. Marek et al. [[9]](https://arxiv.org/abs/2507.07101) look at preserving the half-life of the second moment in tokens. We’ll see in Appendix F why this agrees with our rule to first order.

**Central flows and finite steps.** In full-batch neural network training, Cohen et al. [[10]](https://arxiv.org/abs/2103.00065) observe that the largest eigenvalue of the loss Hessian often stays near the threshold at which gradient descent on a quadratic would become unstable. This is known as the *edge of stability*. A particularly interesting takeaway from their subsequent work on central flows [[4]](https://arxiv.org/abs/2410.24206) is that oscillations in a sharp direction can affect the average motion of the weights in other directions. Schmid and Murray [[11]](https://arxiv.org/abs/2611.00473) study how the mean and covariance of SGD evolve together at finite step sizes. For scalar RMSProp, we’ll look at how these fluctuations enter the moving average and why changing the batch size can change the fluctuations themselves.

## Deriving the batch-size scaling law

### The crossover batch size

Let $\ell_i(w)$ be the loss on example $i$, $L(w)=\mathbb E_i[\ell_i(w)]$ the population loss and $C(w)=\operatorname{Cov}_i(\nabla\ell_i(w))$ the covariance of the individual gradients. We’ll use $\mathcal A_t$ to denote an average over a short window of steps around $t$, and $\bar w_t=\mathcal A_t[w_s]$ to denote the average weights in that window.

We define the **crossover batch size** to be

$$
B_*=\frac{\mathcal A_t[\operatorname{tr} C(w_s)]}
{\mathcal A_t[\|\nabla L(w_s)\|^2]}
$$

whenever the denominator is positive. Notice where we take the average in the denominator. In the example where the weights oscillate across a minimum, squaring the gradient before averaging lets us keep track of how large the gradients were on *both* sides of the minimum. If the weights barely move within the window, we can evaluate both quantities at $\bar w_t$ and we get the simple gradient noise scale.

### From minibatch gradients to a stochastic central flow

At step $s$ we independently sample $B$ examples with replacement and average their gradients to get $g_s$. Scalar RMSProp keeps one number $v_s$ for the entire model. Leaving out the small numerical stabilizer for now, we have

$$
\begin{aligned}
v_s&=\beta v_{s-1}+(1-\beta)\|g_s\|^2,\\
w_{s+1}&=w_s-\frac{\eta}{\sqrt{v_s}}g_s.
\end{aligned}
$$

If we condition on everything that’s happened before we draw the batch, which we’ll denote by $\mathcal F_s$, we get

$$
\begin{aligned}
\mathbb E[g_s\mid\mathcal F_s]&=\nabla L(w_s),\\
\mathbb E[\|g_s\|^2\mid\mathcal F_s]
&=\|\nabla L(w_s)\|^2+\frac{\operatorname{tr}C(w_s)}{B}.
\end{aligned}
$$

So if we double the batch size at a given set of weights, the mean gradient stays the same and the variance of each coordinate gets cut in half. How much does this change the quantity we feed into RMSProp? It depends on how large the variance was relative to the squared mean to begin with.

To keep track of the two averages, we’ll write

$$
\begin{aligned}
F&=\mathcal A_t[\nabla L(w_s)],\\
A&=\mathcal A_t[\|\nabla L(w_s)\|^2],\\
D&=\mathcal A_t[\operatorname{tr}C(w_s)].
\end{aligned}
$$

The average input to the EMA is then $Q_B=A+D/B=A(1+B_*/B)$. This is where the crossover comes from. At $B=B_*$, exactly half of $Q_B$ comes from sampling noise.

Writing $\nu_t=\mathcal A_t[v_s]$, we can now average both updates over the window and approximate the differences by derivatives. This gives us our stochastic scalar RMSProp central flow.

$$
\begin{aligned}
\frac{d\bar w}{dt}&=-\frac{\eta}{\sqrt{\nu}}F,\\
\frac{d\nu}{dt}&=\frac{1-\beta}{\beta}(Q_B-\nu).
\end{aligned}
$$

The extra $\beta$ in the denominator comes from writing the difference $v_s-v_{s-1}$ in terms of the current $v_s$. We’re also assuming the window is long enough to average out much of the sampling noise and short enough that $1/\sqrt{v_s}$ barely changes. Since $v_s$ actually depends on $g_s$, we can’t just invoke independence to pull it outside the average. We work through the errors involved in these approximations in Appendix A.

### Moving to example time

Each step advances us by $B$ examples, so we can change variables from the step $t$ to the number of examples $n=Bt$. Let $W_B(n)=\bar w_B(n/B)$ and $V_B(n)=\nu_B(n/B)$. Applying the chain rule gives

$$
\begin{aligned}
\frac{dW_B}{dn}&=-\frac{\eta_B}{B\sqrt{V_B}}F(W_B,n),\\
\frac{dV_B}{dn}&=\lambda_B\big(Q_B(W_B,n)-V_B\big),\\
\lambda_B&=\frac{1-\beta_B}{B\beta_B}.
\end{aligned}
$$

At this point we make an important assumption. If we’re at the same central weights and have seen the same number of examples, we assume both runs have the same local averages $F$, $A$ and $D$. This is a stronger assumption than using the same model and data. Two runs could be centered at exactly the same weights and one could be oscillating much more than the other.

### Matching the EMA and learning rate

Suppose that along the reference trajectory the ratio of the two inputs to the EMA is constant. We’ll call this ratio $q$.

$$
q=\frac{Q_B}{Q_{B_0}}
=\frac{A+D/B}{A+D/B_0}
=\frac{1+B_*/B}{1+B_*/B_0}.
$$

The two inputs can change quite a bit throughout training. We just need one to be a constant multiple of the other. If we initialize $V_B(0)=qV_{B_0}(0)$ and have both EMAs respond at the same rate per example, we get $V_B(n)=qV_{B_0}(n)$. To get the same motion of the weights, we then need to compensate for this factor of $q$ in the denominator of the update.

$$
\begin{aligned}
\frac{1-\beta_B}{B\beta_B}
&=\frac{1-\beta_{B_0}}{B_0\beta_{B_0}},\\
\frac{\eta_B}{B\sqrt{qV_{B_0}}}
&=\frac{\eta_{B_0}}{B_0\sqrt{V_{B_0}}}.
\end{aligned}
$$

Solving the first equation gives us the EMA coefficient in the introduction. Solving the second gives us $\eta_B=\kappa\sqrt q\,\eta_{B_0}$. The factor of $\kappa$ accounts for how many fewer updates we make and the factor of $\sqrt q$ accounts for how much smaller the denominator of each update is. Substituting for $q$, we get

$$
\eta(B)\propto\sqrt{B(B+B_*)},\qquad
\frac{1-\beta(B)}{\beta(B)}\propto B.
$$

What’s particularly useful about this argument is that we never had to assume the moving average had caught up to the current gradient statistics. Even while both EMAs are catching up, the central weights agree throughout the continuous trajectory under the assumptions in Appendix C. How closely discrete RMSProp follows this prediction is something we can test experimentally.

### What contributes to the second moment?

Going back to the oscillating weights, we can be a little more precise about how much they contribute to $A$ and $D$. Write $w_s=\bar w+\delta_s$ and let $\Sigma=\mathcal A_t[\delta_s\delta_s^\top]$ be the temporal covariance of the weights. At $\bar w$, let $g_i$ and $H_i$ be the gradient and Hessian for example $i$, and let $g$ and $H$ be their population averages. We’ll use $\langle U,V\rangle_F=\operatorname{tr}(U^\top V)$ and define

$$
\mathcal K[X]=\mathbb E_i[(H_i-H)X(H_i-H)].
$$

If we expand the population gradient to second order and use a local linear approximation for each example’s gradient when we square it, we get

$$
\begin{aligned}
F&\simeq g+\tfrac12\nabla_{\bar w}\langle H,\Sigma\rangle_F,\\
A&\simeq\|g\|^2+\langle H^2,\Sigma\rangle_F,\\
D&\simeq\operatorname{tr}C+\operatorname{tr}\mathcal K[\Sigma].
\end{aligned}
$$

In the first line we hold $\Sigma$ fixed when differentiating. This gives the curvature correction in the central flow. The second line tells us that the same amount of movement in a sharper direction gives us a larger squared gradient. The third line is a little less obvious. Two examples can agree perfectly on the gradient at $\bar w$ and have very different Hessians. As soon as we move away from $\bar w$, their gradients start to disagree. In other words, oscillating around the center can itself introduce more sampling noise.

Putting these together, we get

$$
B_*\simeq\frac{\operatorname{tr}C+\operatorname{tr}\mathcal K[\Sigma]}
{\|g\|^2+\langle H^2,\Sigma\rangle_F}.
$$

This approximation is particularly useful for interpreting the terms. For nonquadratic losses, products of the gradient and third derivatives can also contribute at this order. We include them in Appendix B and use the original, unexpanded moments in the invariance result.

### Interpreting the crossover

When both batches are small compared to $B_*$, most of the second moment comes from sampling noise. In this case $q\simeq1/\kappa$ and we get square-root scaling. When both are large relative to $B_*$, we have $q\simeq1$ and recover linear scaling. In between, we can ask what exponent we’d get if we fit a power law locally.

$$
\frac{d\log\eta_B}{d\log B}
=\frac12+\frac12\frac{B}{B+B_*}.
$$

At the crossover the exponent is $3/4$. So even for a problem where $B_*$ stays fixed throughout training, we’d expect to get different exponents depending on which range of batch sizes we looked at.

In practice we can start by estimating $\operatorname{tr}C(w_0)/\|\nabla L(w_0)\|^2$ at initialization. In our first experiment we know this ratio exactly. In our second we estimate it once and keep it fixed. In our last experiment we look at what happens when we reestimate it throughout training.

## Experiments

There are two questions we’d like to answer with these experiments. (1) How closely do the loss curves line up when we plot them against the number of examples processed? (2) When the losses do line up, how similar are the underlying weights? The second question gets a lot closer to what we actually derived.

We use scalar RMSProp and the same initial weights across batch sizes within each experiment. To compare two curves, we measure the root mean square (RMS) distance between them at the same example counts and divide by how far the reference curve moved over the entire run.

$$
\mathcal E_y(B)=
\frac{\sqrt{\frac1m\sum_{j=1}^m
\|y_B(n_j)-y_{\mathrm{ref}}(n_j)\|^2}}
{\|y_{\mathrm{ref}}(n_1)-y_{\mathrm{ref}}(n_m)\|}.
$$

For loss, the denominator is the drop in the reference loss. For weights, it’s the Euclidean distance between the initial and final reference weights. In the first two experiments we average over independent runs *before* comparing the trajectories, and use a prespecified threshold of 5% for the loss discrepancy. Averaging across runs gives us a way to estimate the central motion, although it can differ from averaging over time within a single run.

### Gaussian linear regression with a known crossover

We start with noiseless linear regression in 63 dimensions, where $x\sim\mathcal N(0,I_d)$, the target weights are zero and the loss on a single example is $\ell_x(w)=\tfrac12(x^\top w)^2$. What makes this example particularly nice is that we know the population loss and the gradient noise scale everywhere away from the minimum.

$$
L(w)=\tfrac12\|w\|^2,\qquad
\operatorname{tr}C(w)=(d+1)\|\nabla L(w)\|^2.
$$

So $B_*=64$ even after we average over time. We can pick batch sizes on either side of 64 and test the interpolation without fitting anything to the loss curves.

We initialize every weight to $0.25$, use $\eta_8=3.6\times10^{-4}$ and $\beta_8=0.999$, and train with batches of 8, 32, 128 and 512. We initialize each EMA to $(1+64/B)\|w_0\|^2$. Across 80 independent runs at each batch size, the mean population loss drops from $1.96875$ to about $0.030$ over 131,072 examples. The largest RMS discrepancy from the batch of 8 is **0.019%** of the reference loss drop.

We can also solve the central flow independently by taking $F=W$, $A=\|W\|^2$ and $D=64\|W\|^2$. The prediction for the first weight goes from $0.25$ to about $0.031$. Comparing this to the average first weight we actually observe, the largest RMS discrepancy is **0.180%** of the reference displacement. This gives us a check on the central flow itself, since all four runs could have agreed with one another and still followed a different trajectory from the one we predicted.

**How much does the interpolation matter?** In a separate experiment we start at $B_0=10$ with the same reference learning rate and EMA coefficient, and scale to 20 and 50. We train for 131,000 examples, record every 1,000 examples and average over 80 runs. Within each batch size we use the same initial weights and sampling streams for all three methods.

*Table 1. RMS loss discrepancy relative to the batch of 10.*

| Scaling rule | $B=20$ | $B=50$ |
|---|---:|---:|
| Central flow | 0.024% | 0.012% |
| Square-root (SDE) | 2.031% | 7.062% |
| Linear | 10.008% | 19.047% |

All three batch sizes are below the crossover. So why do we already see a fairly large difference between the square-root rule and ours at 50? At this batch size the fraction of the second moment that comes from the squared population gradient is $50/(50+64)$, or about 44%. We’d be ignoring almost half of the second moment if we assumed noise dominated here.

For linear scaling and our rule we use the same EMA coefficient transformation. For the SDE baseline we use $\eta_B=\sqrt\kappa\,\eta_{B_0}$, $\beta_B=1-\kappa(1-\beta_{B_0})$ and divide both the initial EMA and the stabilizer inside the square root by $\kappa$. We didn’t retune any of the methods for individual batch sizes, so Table 1 compares the full sets of hyperparameter changes.

### Nonlinear classification with an estimated crossover

We next train a small MLP on the scikit-learn Digits dataset. The network has a 64-dimensional input, a hidden layer of 12 units with a tanh activation and a 10-way output, giving us 910 parameters. We use cross-entropy loss, a stratified 80/20 split and standardized inputs. Computing the individual gradients on the training set at initialization gives us $\widehat B_*=27.89$, which we use for the entire run.

We set the hyperparameters relative to $B_0=16$, with $\eta_{16}=0.005320346268113$ and $\beta_{16}=0.999$. We train at the same four batch sizes as in the previous experiment for 81,920 examples and average over 18 independent runs. For the comparison in Table 2 we again use the batch of 8 as our reference.

*Table 2. Training loss at the end of the run and RMS discrepancies over the entire run on Digits.*

| Batch size | Final training loss | Loss error | Weight error |
|---:|---:|---:|---:|
| 8 | 0.205 | — | — |
| 32 | 0.179 | 1.12% | 3.39% |
| 128 | 0.147 | 2.45% | 7.97% |
| 512 | 0.125 | 3.16% | 11.14% |

Looking just at the loss column, every batch size passes our 5% threshold. However, the curves gradually separate later in training, with the largest batch ending up at a training loss of $0.125$ compared to $0.205$ for the smallest. What we find particularly interesting is what happens when we do the same calculation for all 910 weights. At a batch size of 512 we go from a 3.16% discrepancy in loss to an **11.14%** discrepancy in the weights.

There are a few things that could be going on here. Our estimate of the crossover might become less accurate as training progresses, the weights might fluctuate differently at different batch sizes, or the individual updates might be large enough that the continuous approximation starts to break down. We didn’t integrate a separate covariance model for Digits, so we can’t distinguish these explanations from this experiment alone.

### Language-model pretraining with a changing crossover

For our last experiment we train a 12-layer, GPT-2-style decoder-only transformer with 123,849,984 parameters on TinyStories [[12]](https://arxiv.org/abs/2305.07759). Each example is a sequence of 256 tokens. We train on 50,000 sequences, or 12.8 million tokens, and use a validation set of 1,000 sequences. Our reference run uses a batch size of 1, a learning rate of $0.01$ and an EMA coefficient of $0.99$. We compare it to runs with batches of 5, 10, 20 and 25 sequences.

Here we’re especially interested in what happens to the estimate of $B_*$ as the model learns. Starting at initialization, we take 128 calibration sequences every 1,000 training sequences and estimate the two gradient moments on the **reference model**. We then use these same estimates at the corresponding token counts in all four larger-batch runs. So we’re testing how well we can transfer a training run when we have access to its gradient statistics.

At the $j$th calibration, $n_j=1000j$ for $j=0,\ldots,49$, we set

$$
\begin{aligned}
\widehat B_*(n_j)&=\frac{\widehat{\operatorname{tr} C(w_1(n_j))}}
{\widehat{\|\nabla L(w_1(n_j))\|^2}},\\
q_j&=\frac{1+\widehat B_*(n_j)/B}{1+\widehat B_*(n_j)},\\
\eta_B(n_j)&=0.01B\sqrt{q_j},\\
\varepsilon_B(n_j)&=10^{-12}q_j,\qquad
\beta_B=\frac{0.99}{0.99+0.01B}.
\end{aligned}
$$

We hold the learning rate and stabilizer fixed until the next calibration and initialize the EMA to $q_0$ times the reference value of $1050.58543$. Our SDE baseline uses $\eta_B=0.01\sqrt B$, $\beta_B=1-0.01B$, $v_{B,0}=v_{1,0}/B$ and $\varepsilon_B=10^{-12}/B$ throughout training.

*Table 3. The first three columns after batch size give the reference-adaptive settings. The last calibration occurs at 12.544 million tokens. The SDE settings stay fixed.*

| $B$ | Initial $\eta_B$ | Final $\eta_B$ | $\beta_B$ | SDE $\eta_B$ | SDE $\beta_B$ |
|---:|---:|---:|---:|---:|---:|
| 1 | 0.010000 | 0.010000 | 0.990000 | — | — |
| 5 | 0.036776 | 0.023910 | 0.951923 | 0.022361 | 0.950000 |
| 10 | 0.069543 | 0.036366 | 0.908257 | 0.031623 | 0.900000 |
| 20 | 0.134898 | 0.057980 | 0.831933 | 0.044721 | 0.800000 |
| 25 | 0.167556 | 0.068191 | 0.798387 | 0.050000 | 0.750000 |

[![Figure 1. Training and validation loss over 12.8 million tokens. The reference-adaptive runs on the left track the dashed reference more closely than the SDE runs on the right.](/media/batch-size/llm_loss.png)](/media/batch-size/llm_loss.png)

Figure 1 shows the training losses on top and the validation losses on the bottom. The dashed black curve in all four plots is the same batch of 1 run. Looking down the right column, we see that as we increase the batch size the SDE runs fall progressively further behind the reference. On the left, the curves are close enough that it’s actually fairly difficult to tell which batch size we’re looking at, particularly towards the end of training.

*Table 4. Final losses and RMS discrepancies as percentages of the reference loss drop. We use all 51 evaluations, including initialization, for each curve.*

| $B$ | Method | Final train | Final validation | Train RMS | Validation RMS |
|---:|---|---:|---:|---:|---:|
| 1 | Reference | 3.8886 | 4.0207 | — | — |
| 5 | Adaptive | 3.8648 | 3.9985 | **0.88%** | **0.88%** |
| 5 | SDE | 3.9365 | 4.0696 | 1.05% | 1.05% |
| 10 | Adaptive | 3.8539 | 3.9890 | **1.25%** | **1.25%** |
| 10 | SDE | 3.9965 | 4.1298 | 2.27% | 2.24% |
| 20 | Adaptive | 3.8582 | 3.9888 | **1.18%** | **1.20%** |
| 20 | SDE | 4.1018 | 4.2336 | 4.42% | 4.38% |
| 25 | Adaptive | 3.8883 | 4.0140 | **1.23%** | **1.25%** |
| 25 | SDE | 4.1432 | 4.2695 | 5.28% | 5.24% |

We originally wanted to see if we could get closer to the reference training loss at a majority of the four batch sizes. We end up getting closer at all four, and see the same thing for validation loss. The largest training loss discrepancy goes from 5.28% with SDE scaling to 1.25% with our schedule. At $B=25$ the discrepancy drops by about 76.6%. One subtlety here is that our lowest final validation loss occurs at $B=20$, whereas the closest match to the reference validation *curve* occurs at $B=5$.

[![Figure 2. Estimated crossover and gradient moments above, learning rates and effective steps per example below. Solid lines show reference-adaptive scaling and dotted lines show SDE scaling in the lower plots.](/media/batch-size/llm_diagnostics.png)](/media/batch-size/llm_diagnostics.png)

The top left plot in Figure 2 gives us some idea of how much we would have missed by only estimating $B_*$ at initialization. The estimate starts at $1.346$, reaches $8.077$ after 256,000 tokens and $12.943$ after 512,000 tokens. Looking at the top right plot, the variance of the individual gradients actually drops early on. The squared norm of the mean gradient just drops much faster. Across our 50 measurements, the median crossover is $26.063$, the maximum is $52.806$ and the final estimate is $26.907$.

The bottom left plot shows how this affects the learning rates. For instance, at $B=25$ we start at about $0.168$ and end up at $0.068$. Given how well the loss curves line up, we were curious how closely we were matching the quantity we used to derive the scaling rule in the first place. In the bottom right plot we take the effective step per example and divide it by the corresponding value for the reference run.

$$
R_B(n)=\frac{\eta_B(n)/(B\sqrt{v_B(n)+\varepsilon_B(n)})}
{\eta_1(n)/\sqrt{v_1(n)+\varepsilon_1(n)}}.
$$

If the coefficients matched exactly, we’d see a horizontal line at 1. What’s surprising is that the dotted SDE curves are actually closer to this line. For batches of 5, 10, 20 and 25, the RMS deviations from 1 are respectively 10.19%, 22.05%, 39.49% and 46.33% for our schedule, compared with 3.66%, 8.24%, 14.29% and 18.36% for SDE scaling. **The ordering reverses at every batch size when we go from measuring the loss to measuring the instantaneous step coefficient.**

There are a few limitations to how we can interpret this. We’re looking at the logged EMA at each evaluation, whereas the theory uses a local average of the EMA. We have one run per configuration and no saved parameter trajectories or covariance measurements for this comparison. We also changed several hyperparameters together and didn’t run a baseline with the crossover fixed at its initial value. So we can’t say how much of the improvement came from updating the crossover. Finally, the calibration sequences cost extra computation. We’re matching the number of training tokens here, and a comparison at equal total compute would need to account for that cost.

## When does the scaling law break down?

**The crossover can change during training.** One way to understand the last plot is to think about what happens immediately after a calibration. We can change the learning rate as soon as we get a new estimate of $B_*$. The EMA, on the other hand, still contains information about all of the gradients we’ve seen up to that point.

To see this, suppose we give both EMAs the same prescribed weight trajectory, match their initial values up to a factor of $q_0$ and let their inputs have a time-dependent ratio $q(n)=Q_B(n)/Q_{B_0}(n)$. Solving the two EMA equations with the same rate $\lambda$ gives us

$$
\begin{aligned}
V_B(n)-q_0V_{B_0}(n)
&=\lambda\int_0^n e^{-\lambda(n-s)}
[q(s)-q_0]Q_{B_0}(s)\,ds.
\end{aligned}
$$

So what matters for the mismatch is how much the ratio has changed over the history the EMA remembers, weighted by how large the input was at the time. This makes us curious whether a schedule that averages the gradient statistics over a similar timescale would do a better job of matching the effective steps. Appendix D works through what happens when we also allow the weights to move in response to this error.

**The fluctuations can change with batch size.** Even if we could keep $B_*$ fixed, we’d still have to justify using the same local averages in both runs. Consider a quadratic loss and freeze the effective step at $\alpha_B=\eta_B/\sqrt{V_B}$. If the fluctuations have a stationary covariance $S$ across runs, it satisfies

$$
HS+SH=\alpha_B HSH+\frac{\alpha_B}{B}\big(C+\mathcal K[S]\big).
$$

Here $S$ measures variation across runs. To equate this to the variation $\Sigma$ over time we’d need the fluctuations to be locally stationary and mix sufficiently quickly. Our scaling keeps $\alpha_B/B$ fixed, so the last term stays the same for a given $S$. The coefficient of $HSH$, however, grows by a factor of $\kappa$. Subtracting the equations for the two batch sizes tells us they can only have the same stationary covariance if $HSH=0$, meaning all the fluctuations are in flat directions.

For small effective steps we might be able to ignore this difference. Near the edge of stability, the product $\alpha_B\lambda_{\max}(H)$ is already close to 2. Multiplying the effective step by $\kappa>1$ can push us past the stability threshold for the frozen quadratic. The actual RMSProp denominator can adapt, so we can’t conclude that the model will diverge. What we can see is why imposing the same stability condition on both runs is problematic.

## Conclusion and future directions

We started out trying to understand how to change the hyperparameters of scalar RMSProp so that two models follow the same trajectory when they see the same amount of data. What ties square-root and linear scaling together is the relative contribution of sampling noise to the moving average. Once we account for how much the average changes in magnitude and how quickly it responds to new examples, we can match the entire central trajectory under the common-moment and constant-ratio assumptions.

What we found most interesting across the three experiments was how our answer depended on what we chose to measure. In Gaussian regression we could predict the motion of an individual weight quite accurately. On Digits the losses agreed much more closely than the paths through weight space did. On TinyStories the schedule that came closest to the reference loss at every batch size was also the one that did a worse job of matching the instantaneous step coefficient at every batch size.

This leaves us with a few questions we’d like to explore. Can we model how the fluctuations evolve near the edge of stability well enough to predict when the two runs start to separate? On TinyStories, how much do we gain by updating the crossover compared with estimating it once, and could we recover that improvement by estimating the moments directly on the larger batch run? Finally, what happens when every parameter has its own moving average? Different coordinates can be on opposite sides of the crossover at the same time. Understanding how to account for that seems particularly important if we want to extend the analysis to coordinatewise RMSProp and eventually to Adam, where we also have a first moment to keep track of.

## References

[1] J. Hilton, K. Cobbe, and J. Schulman. Batch size-invariance for policy optimization. *NeurIPS*, 2022. [arXiv:2110.00641](https://arxiv.org/abs/2110.00641)

[2] X. Wang and L. Aitchison. Batch size invariant Adam. 2024. [arXiv:2402.18824](https://arxiv.org/abs/2402.18824)

[3] P. Goyal, P. Dollár, R. Girshick, P. Noordhuis, L. Wesolowski, A. Kyrola, A. Tulloch, Y. Jia, and K. He. Accurate, large minibatch SGD: Training ImageNet in 1 hour. 2017. [arXiv:1706.02677](https://arxiv.org/abs/1706.02677)

[4] J. M. Cohen, A. Damian, A. Talwalkar, J. Z. Kolter, and J. D. Lee. Understanding optimization in deep learning with central flows. *ICLR*, 2025. [arXiv:2410.24206](https://arxiv.org/abs/2410.24206)

[5] D. Granziol, S. Zohren, and S. Roberts. Learning rates as a function of batch size: A random matrix theory approach to neural network training. *Journal of Machine Learning Research*, 23(173), pp. 1–65, 2022. [JMLR](https://www.jmlr.org/papers/v23/20-1258.html)

[6] S. Malladi, K. Lyu, A. Panigrahi, and S. Arora. On the SDEs and scaling rules for adaptive gradient algorithms. *NeurIPS*, 2022. [arXiv:2205.10287](https://arxiv.org/abs/2205.10287)

[7] S. McCandlish, J. Kaplan, D. Amodei, and OpenAI Dota Team. An empirical model of large-batch training. 2018. [arXiv:1812.06162](https://arxiv.org/abs/1812.06162)

[8] S. Li, P. Zhao, H. Zhang, X. Sun, H. Wu, D. Jiao, W. Wang, C. Liu, Z. Fang, J. Xue, Y. Tao, B. Cui, and D. Wang. Surge phenomenon in optimal learning rate and batch size scaling. *NeurIPS*, 2024. [arXiv:2405.14578](https://arxiv.org/abs/2405.14578)

[9] M. Marek, S. Lotfi, A. Somasundaram, A. G. Wilson, and M. Goldblum. Small batch size training for language models: When vanilla SGD works, and why gradient accumulation is wasteful. *NeurIPS*, 2025. [arXiv:2507.07101](https://arxiv.org/abs/2507.07101)

[10] J. M. Cohen, S. Kaur, Y. Li, J. Z. Kolter, and A. Talwalkar. Gradient descent on neural networks typically occurs at the edge of stability. *ICLR*, 2021. [arXiv:2103.00065](https://arxiv.org/abs/2103.00065)

[11] C. Schmid and J. M. Murray. Stochastic learning flow: Moment equations for stochastic gradient descent at finite step size. Preprint, 2026. [arXiv:2611.00473](https://arxiv.org/abs/2611.00473)

[12] R. Eldan and Y. Li. TinyStories: How small can language models be and still speak coherent English? 2023. [arXiv:2305.07759](https://arxiv.org/abs/2305.07759)

## Appendix

**All proofs in this appendix are AI-generated.**

### A. Rigorous setup and the time-averaged model

**Sampling and regularity.** We draw examples from a probability space $(\mathcal I,\mathcal J,P)$. We assume each $\ell_i:\mathbb R^d\to\mathbb R$ is measurable in $i$ and differentiable in $w$, that we can interchange differentiation and expectation where needed, and that the moments we use are finite. For the Taylor expansions we assume locally bounded gradients and derivatives through order four on the relevant line segments, uniformly in $i$ or with integrable bounds sufficient for the remainders below.

We start from $w_0$ and $v_{-1}>0$, independent of future draws, with $\eta>0$ and $0<\beta<1$. At step $s$, the weights and previous EMA are measurable with respect to $\mathcal F_s=\sigma(w_0,v_{-1},i_{r,j}:r<s,1\le j\le B)$. We draw the next $B$ examples independently of this history and of one another.

**Conditional moments.** Given $\mathcal F_s$, each centered gradient $\xi_j=\nabla\ell_{i_{s,j}}(w_s)-\nabla L(w_s)$ has mean zero and covariance $C_s=C(w_s)$. Averaging and taking the conditional outer product gives

$$
\begin{aligned}
\mathbb E[g_s\mid\mathcal F_s]&=\nabla L(w_s),\\
\operatorname{Cov}(g_s\mid\mathcal F_s)
&=B^{-2}\sum_{j,k}\mathbb E[\xi_j\xi_k^\top\mid\mathcal F_s]\\
&=B^{-2}\sum_{j=1}^B C_s=C_s/B.
\end{aligned}
$$

The cross terms vanish by conditional independence. Taking the trace of the second moment gives the expression for $\mathbb E[\|g_s\|^2\mid\mathcal F_s]$ in the main text. For a uniform sample without replacement from $N>1$ examples, the covariance at fixed weights becomes $(N-B)C_s/[B(N-1)]$ with population normalization. Random reshuffling introduces additional dependence on past draws.

**Local averaging.** Take a fixed window $I_t=\{t-m,\ldots,t+m\}$ of $M=2m+1$ steps and write $\mathcal A_t[f_s]=M^{-1}\sum_{s\in I_t}f_s$. There’s a subtlety here. Our average weights $\bar w_t$ depend on the batches we draw in this window. This is why we conditioned on the history just before each draw. Define the two sampling errors

$$
e_s=g_s-\nabla L(w_s),\qquad
r_s=\|g_s\|^2-\mathbb E[\|g_s\|^2\mid\mathcal F_s].
$$

Both are martingale differences. For $j<s$ we have $\mathbb E[e_j^\top e_s]=\mathbb E[e_j^\top\mathbb E[e_s\mid\mathcal F_s]]=0$, and similarly for $r_jr_s$. If $\mathbb E\operatorname{tr}C_s\le K_C$ and $\mathbb E r_s^2\le K_r$ throughout the window, we get

$$
\begin{aligned}
\mathbb E\|\mathcal A_t[e_s]\|^2
&=\frac{1}{M^2}\sum_{s\in I_t}\frac{\mathbb E\operatorname{tr}C_s}{B}
\le\frac{K_C}{MB},\\
\mathbb E|\mathcal A_t[r_s]|^2&\le\frac{K_r}{M}.
\end{aligned}
$$

A uniform fourth moment for $g_s$ suffices for the second bound. The actual averages are $F+\mathcal A_t[e_s]$ and $Q_B+\mathcal A_t[r_s]$. These estimates apply to a fixed window. Controlling many windows requires an additional argument, and even small absolute errors can matter when the gradient gets very small.

**Freezing the preconditioner.** Shifting the window forward by one step gives $\bar w_{t+1}-\bar w_t=-\eta\mathcal A_t[v_s^{-1/2}g_s]$. For $v_s\ge v_{\min}>0$, the derivative of $v^{-1/2}$ has magnitude at most $1/(2v_{\min}^{3/2})$. Applying the mean value theorem and then Cauchy–Schwarz gives

$$
\begin{aligned}
&\left\|\mathcal A_t[v_s^{-1/2}g_s]-\nu_t^{-1/2}\mathcal A_t[g_s]\right\|\\
&\quad\le\frac{\mathcal A_t[|v_s-\nu_t|\|g_s\|]}{2v_{\min}^{3/2}}\\
&\quad\le\frac{\sqrt{\mathcal A_t[(v_s-\nu_t)^2]\mathcal A_t[\|g_s\|^2]}}{2v_{\min}^{3/2}}=:P_t.
\end{aligned}
$$

If the EMA and squared gradients stay in $[0,K]$ throughout the window and the preceding step, then $|v_s-v_{s-1}|\le(1-\beta)K$. The range of the EMA within the window is at most $(M-1)(1-\beta)K$. This gives us one way for $P_t$ to be small when the EMA stays sufficiently far from zero.

Rearranging the discrete update gives $v_s-v_{s-1}=\frac{1-\beta}{\beta}(\|g_s\|^2-v_s)$. Combining our bounds, we have

$$
\begin{aligned}
\bar w_{t+1}-\bar w_t&=-\eta\nu_t^{-1/2}F+R_t^w,\\
\|R_t^w\|&\le\eta P_t+\eta\nu_t^{-1/2}\|\mathcal A_t[e_s]\|,\\
\nu_t-\nu_{t-1}&=\frac{1-\beta}{\beta}(Q_B-\nu_t)+R_t^v,\\
|R_t^v|&=\frac{1-\beta}{\beta}|\mathcal A_t[r_s]|.
\end{aligned}
$$

Finally, for a twice continuously differentiable interpolation $f$, integrating $f'$ over a unit interval and using $\|f'(t+u)-f'(t)\|\le |u|\sup\|f''\|$ bounds the difference between the forward or backward difference and $f'(t)$ by $\tfrac12\sup\|f''\|$ on that interval. Dropping these errors gives the central flow once we specify how the moments depend on the state. We’d need control of the errors over the entire training run to prove that discrete RMSProp stays close to this flow.

### B. Taylor expansions and the covariance terms

Let $T_i=\nabla^3\ell_i(\bar w)$, $T=\mathbb E_i[T_i]$ and $(T:X)_a=\sum_{j,k}T_{ajk}X_{jk}$. In particular $T:\Sigma=\nabla_{\bar w}\langle H,\Sigma\rangle_F$ holding $\Sigma$ fixed. We take population expectations over fresh examples at the center. Let $m_3=\mathcal A_t[\|\delta_s\|^3]$.

Taylor expanding the gradient gives

$$
\nabla L(\bar w+\delta_s)
=g+H\delta_s+\tfrac12 T[\delta_s,\delta_s]+R_s,
\qquad \|R_s\|\le K_4\|\delta_s\|^3/6,
$$

where $K_4$ bounds the fourth derivative in operator norm. Since $\mathcal A_t[\delta_s]=0$, averaging removes the linear term. If we first square the expansion, the linear term again averages to zero, but its square gives $\mathcal A_t[\delta_s^\top H^2\delta_s]=\langle H^2,\Sigma\rangle_F$. We also get a product of the constant and quadratic terms. Putting this together gives

$$
\begin{aligned}
F&=g+\tfrac12 T:\Sigma+\mathcal A_t[R_s],\\
\|\mathcal A_t[R_s]\|&\le K_4m_3/6,\\
A&=\|g\|^2+\langle H^2,\Sigma\rangle_F
+g^\top(T:\Sigma)+O(m_3).
\end{aligned}
$$

For $D$, we repeat the calculation for the difference between each example’s gradient and the population gradient. Write $\widetilde g_i=g_i-g$ and similarly for $H_i$ and $T_i$. Cyclicity of the trace gives

$$
\mathcal A_t\mathbb E_i[\delta_s^\top\widetilde H_i^2\delta_s]
=\mathbb E_i\operatorname{tr}(\widetilde H_i\Sigma\widetilde H_i)
=\operatorname{tr}\mathcal K[\Sigma].
$$

Since $\operatorname{tr}C(w)=\mathbb E_i\|\nabla\ell_i(w)-\nabla L(w)\|^2$, the expansion becomes

$$
D=\operatorname{tr}C+\operatorname{tr}\mathcal K[\Sigma]
+\mathbb E_i[\widetilde g_i^\top(\widetilde T_i:\Sigma)]+O(m_3).
$$

The local bounds in Appendix A control the higher products by a constant times $m_3$. For $\|\delta_s\|\le\rho$ we have $m_3\le\rho\operatorname{tr}\Sigma$. Shrinking the window of fluctuations can make this remainder small, but both third-derivative products above are still of order $\Sigma$. We can drop them when they’re small relative to the moments we retain. They vanish exactly for quadratic individual losses. A small population gradient alone doesn’t tell us how large the individual gradient products are.

**Another way to see the Hessian term.** For a fresh minibatch Hessian $H_B=B^{-1}\sum_j H_{i_j}$, independence of different draws gives

$$
\begin{aligned}
\mathbb E[H_B^2]
&=B^{-2}\big(B\mathbb E_i[H_i^2]+B(B-1)H^2\big)\\
&=H^2+B^{-1}\mathbb E_i[(H_i-H)^2].
\end{aligned}
$$

Taking the Frobenius product with $\Sigma$ gives $\langle H^2,\Sigma\rangle_F+B^{-1}\operatorname{tr}\mathcal K[\Sigma]$. We never needed the Hessians to commute. For $X\succeq0$, $z^\top\mathcal K[X]z=\mathbb E_i\|X^{1/2}(H_i-H)z\|^2\ge0$. The sampling terms vanish as $B$ grows if the moments stay bounded. If the covariance is also supported on directions satisfying $(\eta/\sqrt\nu)Hu=2u$, we get $\langle H^2,\Sigma\rangle_F=(4\nu/\eta^2)\operatorname{tr}\Sigma$, the deterministic edge-of-stability expression of Cohen et al. [[4]](https://arxiv.org/abs/2410.24206). We don’t impose that condition below.

### C. Exact invariance of the continuous model

**Assumptions.** On $I=[0,N_{\mathrm{train}}]$ and an open weight domain $\Omega$, take $F,A,D$ to be continuous in $(W,n)$ and locally Lipschitz in $W$ uniformly on compact neighborhoods and time intervals. We assume $A,D\ge0$ and that the three functions are shared across batch sizes and independent of the EMA. For the unexpanded moments, even matching the covariance may leave differences in higher moments.

The example-time equations have locally unique solutions on $\Omega\times(0,\infty)$. The integrating factor for the EMA gives $V_B(n)\ge e^{-\lambda_B n}V_B(0)>0$ wherever the solution exists. We assume the reference solution exists throughout $I$.

**Per-example central-flow invariance.** Suppose $B=\kappa B_0$ and $Q_B(W_{B_0},n)=q_0 Q_{B_0}(W_{B_0},n)$ for a constant $q_0>0$ along the reference path. Initialize $W_B(0)=W_{B_0}(0)$ and $V_B(0)=q_0V_{B_0}(0)>0$. Set

$$
\eta_B=\kappa\sqrt{q_0}\,\eta_{B_0},\qquad
\beta_B=\frac{\beta_{B_0}}{\beta_{B_0}+\kappa(1-\beta_{B_0})}.
$$

Then the unique scaled solution exists throughout $I$ and satisfies $W_B=W_{B_0}$ and $V_B=q_0V_{B_0}$.

**Proof.** The formula for $\beta_B$ gives $\lambda_B=\lambda_{B_0}=\lambda$. We can check the proposed solution directly. For the weights, the factor multiplying $-F$ is

$$
\frac{\kappa\sqrt{q_0}\eta_{B_0}}{\kappa B_0\sqrt{q_0V_{B_0}}}
=\frac{\eta_{B_0}}{B_0\sqrt{V_{B_0}}}.
$$

For the moving average, evaluating both inputs along the reference path gives

$$
\lambda(Q_B-q_0 V_{B_0})
=q_0\lambda(Q_{B_0}-V_{B_0})
=\frac{d}{dn}(q_0V_{B_0}).
$$

The proposed solution satisfies both equations and initial conditions, and stays in the positive EMA domain for the whole interval. Uniqueness gives the result. We only used proportionality along the reference path. If $F$ vanishes along that path, matching the weights alone needn’t determine the hyperparameters uniquely.

For $A>0$ and constant $D/A=B_*$ we have $q_0=B_0(B+B_*)/[B(B_0+B_*)]$, giving the formula in the introduction. If $A=0$ and $D>0$ throughout, $q_0=1/\kappa$ gives square-root scaling. If $D=0$ and $A>0$, $q_0=1$ gives linear scaling. When both vanish we can still use the proportionality equation without dividing.

**How restrictive is a constant ratio?** For $\kappa\ge1$ we have $1/\kappa\le q\le1$ and

$$
\begin{aligned}
\frac{dq}{dB_*}&=-\frac{(\kappa-1)B_0}{\kappa(B_0+B_*)^2},\\
\kappa q-1&=\frac{(\kappa-1)B_0}{B_0+B_*}
\le\frac{(\kappa-1)B_0}{B_*}\quad(B_*>0),\\
1-q&=\frac{(\kappa-1)B_*}{\kappa(B_0+B_*)}
\le\frac{(\kappa-1)B_*}{\kappa B_0}.
\end{aligned}
$$

When $\kappa>1$, constancy of $q$ is equivalent to constancy of $B_*$ wherever $A>0$. But $q$ can stay close to either limit even as $B_*$ varies considerably. Along a differentiable path we have $dB_*/dn=(D'-B_*A')/A$. Combining this with the first line tells us how sensitive the ratio is locally. Differentiating $\log\eta_B=\mathrm{const}+\tfrac12\log B+\tfrac12\log(B+B_*)$ at fixed $B_*$ gives the exponent in the main text.

For example, suppose $\nabla\ell_i(w)=a_i\nabla L(w)$ with $\mathbb E a_i=1$ and constant variance $\sigma_a^2$. Then $\operatorname{tr}C(w)=\sigma_a^2\|\nabla L(w)\|^2$, and the proportionality survives temporal averaging. In contrast, take $\ell_i(w)=w^2/2+\xi_i w$ with $\mathbb E\xi_i=0$ and $\operatorname{Var}\xi_i=c>0$. Even for this strongly convex loss, $B_*\simeq c/w^2$ can grow without bound as we approach zero in the small-fluctuation approximation.

Finally, starting both EMAs at the same positive value would give an initial drift ratio of $\sqrt{q_0}$ wherever the reference drift is nonzero. Starting each at its own initial input gives the required ratio when both inputs are positive. The unstabilized theorem assumes a strictly positive initial EMA.

### D. Perturbations of the moment prescription

**How closely do the EMAs track each other on a fixed path?** Suppose we drive both EMAs along the same prescribed path $W(n)$, with common rate $\lambda>0$ and matched initial values. Write $Q_b(n)=Q_b(W(n),n)$. If $|Q_B-q_0Q_{B_0}|\le q_0\epsilon Q_{B_0}$ for $0\le\epsilon<1$, we can bound the discrepancy by solving the EMA equations explicitly.

$$
V_b(n)=e^{-\lambda n}V_b(0)+\lambda\int_0^n e^{-\lambda(n-s)}Q_b(s)\,ds.
$$

Subtracting $q_0$ times the reference solution from the scaled solution gives the integral in the main text, with $Q_B-q_0Q_{B_0}$ as the input difference even where the ratio is undefined. Since the kernel and inputs are nonnegative,

$$
\begin{aligned}
|V_B-q_0V_{B_0}|
&\le q_0\epsilon\lambda\int_0^n e^{-\lambda(n-s)}Q_{B_0}(s)\,ds\\
&\le q_0\epsilon V_{B_0}.
\end{aligned}
$$

For $\eta_B=\kappa\sqrt{q_0}\eta_{B_0}$ the ratio of the two effective steps per example is $\sqrt{q_0V_{B_0}/V_B}$. It lies between $1/\sqrt{1+\epsilon}$ and $1/\sqrt{1-\epsilon}$, so the relative error is at most $\epsilon/2+O(\epsilon^2)$ for small $\epsilon$.

**What if the weights respond to the error?** Normalize the scaled EMA by $U_B=V_B/q_0$ and write $X_B=(W_B,U_B)$ and $X_{B_0}=(W_{B_0},V_{B_0})$. Suppose both solutions exist on $I$ and the scaled vector field is Lipschitz in the state with constant $K$ on a region containing both trajectories, with the EMA bounded away from zero. At the reference state the normalized weight equations agree, and the difference between the EMA derivatives is

$$
r(n)=\lambda\left[\frac{Q_B(W_{B_0},n)}{q_0}
-Q_{B_0}(W_{B_0},n)\right].
$$

Let $e(n)=\|X_B(n)-X_{B_0}(n)\|$. Subtract the integral forms of the two equations and add and subtract the scaled vector field at the reference state. The Lipschitz condition gives

$$
e(n)\le e(0)+\int_0^n\big(Ke(s)+|r(s)|\big)\,ds.
$$

Applying Grönwall’s inequality gives the finite-interval bound

$$
\|W_B(n)-W_{B_0}(n)\|\le e(n)
\le e^{Kn}e(0)+\int_0^n e^{K(n-s)}|r(s)|\,ds.
$$

With matched initial states, $Q_{B_0}\le Q_{\max}$ and the relative input bound above, this is at most $\lambda\epsilon Q_{\max}(e^{Kn}-1)/K$ for $K>0$, or $\lambda\epsilon Q_{\max}n$ when $K=0$. This bound can grow quickly with the training horizon.

If the local averages themselves depend on batch size, we use the norm of the full difference between the vector fields at the reference state in place of $|r|$. Its components are $-\eta_{B_0}(F_B-F_{B_0})/(B_0\sqrt{V_{B_0}})$ and $\lambda(Q_B/q_0-Q_{B_0})$, now with $Q_b=A_b+D_b/b$. Extending this bound to the discrete optimizer would also require integrated control of the residuals from Appendix A.

### E. Local covariance dynamics and the finite-step obstruction

Take quadratic individual losses with constant symmetric Hessians $H_i$ and a fixed effective step $\alpha>0$. Let $\mu_s=\mathbb E[w_s]$, $\zeta_s=w_s-\mu_s$ and $S_s=\mathbb E[\zeta_s\zeta_s^\top]$. Write $g_{B,s}$ and $H_{B,s}$ for the fresh minibatch gradient and Hessian evaluated at $\mu_s$. The observed gradient is exactly $g_s=g_{B,s}+H_{B,s}\zeta_s$. Since the batch is independent of $\zeta_s$ and $\mathbb E\zeta_s=0$, we have $\mu_{s+1}=\mu_s-\alpha\nabla L(\mu_s)$. Subtracting this mean gives

$$
\begin{aligned}
\zeta_{s+1}={}&(I-\alpha H)\zeta_s\\
&-\alpha(g_{B,s}-\nabla L(\mu_s))\\
&-\alpha(H_{B,s}-H)\zeta_s.
\end{aligned}
$$

Taking the expected outer product, the cross terms with the first line vanish since the two batch errors have mean zero. For the product of the last two lines we can condition on the batch, leaving a factor of $\mathbb E\zeta_s=0$. In particular the gradient and Hessian of the same example can be correlated. In the squared Hessian error only equal draw indices contribute, giving $\mathcal K[S_s]/B$. We’re left with

$$
S_{s+1}=(I-\alpha H)S_s(I-\alpha H)
+\frac{\alpha^2}{B}\big(C(\mu_s)+\mathcal K[S_s]\big).
$$

Freeze $H,C,\mathcal K$ locally and suppose a stationary covariance exists. Setting both covariances equal to $S$, expanding and dividing by $\alpha$ gives the stationary equation in the main text. For $B=\kappa B_0$ and $\alpha_B=\kappa\alpha_{B_0}$, subtracting the two stationary equations gives $(\kappa-1)\alpha_{B_0}HSH=0$. For distinct batch sizes, $HSH=(HS^{1/2})(HS^{1/2})^\top=0$ implies $HS^{1/2}=0$. If $H$ is nonsingular we’d need $S=0$, which is impossible for $C\ne0$.

For small steps, dropping $\alpha HSH$ gives the same reduced equation for both runs. This can be a good approximation when the reduced equation is well conditioned. For example, with $H\succ0$ and $\mathcal K=0$ we have a Lyapunov equation with a unique solution. In one dimension with curvature $h>0$, gradient variance $c>0$ and $\mathcal K=0$, we can see exactly how the finite step affects the answer.

$$
S_{B_0}=\frac{\alpha_{B_0}c/B_0}{h(2-\alpha_{B_0}h)},\qquad
\frac{S_B}{S_{B_0}}=\frac{2-\alpha_{B_0}h}{2-\kappa\alpha_{B_0}h}.
$$

This holds when both effective steps satisfy $0<\alpha h<2$. The ratio approaches 1 for small steps and can grow arbitrarily large as the scaled step approaches the stability boundary.

### F. EMA conventions and coordinatewise extensions

**Continuous rate and discrete memory.** After $s$ updates, the contribution of the initial EMA decays as $\beta^s$. Matching that decay exactly at equal example counts gives $\beta_B=\beta_{B_0}^\kappa$, which is the half-life perspective in Marek et al. [[9]](https://arxiv.org/abs/2507.07101). Writing $\epsilon=1-\beta_{B_0}$ and holding $\kappa$ fixed gives

$$
\begin{aligned}
\beta_B^{\mathrm{flow}}
&=\frac{1-\epsilon}{1+(\kappa-1)\epsilon}\\
&=1-\kappa\epsilon+\kappa(\kappa-1)\epsilon^2+O(\epsilon^3),\\
\beta_B^{\mathrm{decay}}
&=(1-\epsilon)^\kappa\\
&=1-\kappa\epsilon+\tfrac12\kappa(\kappa-1)\epsilon^2+O(\epsilon^3).
\end{aligned}
$$

The two rules agree to first order. Matching the decay of the initial value leaves open how the EMA responds to new inputs. Our rational rule comes from using the current EMA in the backward difference. Using the previous EMA in a forward difference would give a different continuous approximation.

**Stabilizer.** For a denominator $\sqrt{v_s+\varepsilon_B}$ we set $\varepsilon_B=q_0\varepsilon_{B_0}$ so that the whole denominator scales by $\sqrt{q_0}$. If we add the stabilizer outside the square root, the corresponding rule is $\varepsilon_B=\sqrt{q_0}\varepsilon_{B_0}$. A fixed stabilizer has little effect only when it’s small relative to the relevant denominator scale.

**Coordinatewise RMSProp.** Keeping the squares of the individual coordinates in the expansion from Appendix B gives the following approximation, where $\odot$ denotes elementwise multiplication.

$$
\begin{aligned}
\dot{\bar w}&=-\eta\nu^{-1/2}\odot(g+\tfrac12T:\Sigma),\\
A_{\mathrm{coord}}&\simeq g^{\odot2}+\operatorname{diag}(H\Sigma H),\\
D_{\mathrm{coord}}&\simeq\operatorname{diag}(C)+\operatorname{diag}(\mathcal K[\Sigma]),\\
\dot\nu&=\frac{1-\beta}{\beta}\left(A_{\mathrm{coord}}+
\frac{D_{\mathrm{coord}}}{B}-\nu\right).
\end{aligned}
$$

The full second-order expansions add $g\odot(T:\Sigma)$ to $A_{\mathrm{coord}}$ and $\mathbb E_i[\widetilde g_i\odot(\widetilde T_i:\Sigma)]$ to $D_{\mathrm{coord}}$. For the exact moments of coordinate $j$, let $A_j=\mathcal A_t[(\partial_j L(w_s))^2]$ and $D_j=\mathcal A_t[C_{jj}(w_s)]$. Even if each ratio $q_j=(A_j+D_j/B)/(A_j+D_j/B_0)$ is constant along the reference path, matching the drift with $V_{B,j}=q_j V_{B_0,j}$ requires

$$
\eta_B=\kappa\sqrt{q_j}\,\eta_{B_0}
$$

for every active coordinate. When these ratios differ, we can’t satisfy all of these equations with one learning rate. Coordinates with zero drift can be exceptions. For Adam we’d additionally have to account for the moving average of the gradients themselves.

### G. Experimental details

**Gaussian regression.** For $w=ru$ with $\|u\|=1$, write $x=zu+y$ where $z\sim\mathcal N(0,1)$ and $y\sim\mathcal N(0,I-uu^\top)$ are independent. Since $g_x=x(x^\top w)$ has mean $w$,

$$
\begin{aligned}
\mathbb E\|g_x\|^2
&=r^2\mathbb E[z^2(z^2+\|y\|^2)]\\
&=r^2(3+d-1)=(d+2)r^2,\\
\operatorname{tr}C(w)&=(d+1)\|w\|^2.
\end{aligned}
$$

The last equality survives averaging over any window. This gives the constant ratio without guaranteeing that different batch sizes have identical local averages.

We can sample the batch gradient directly. Let $Z=\sum_{j=1}^B z_j^2\sim\chi_B^2$. Conditional on the $z_j$, the vector $\sum_j z_jy_j$ is Gaussian with covariance $Z(I-uu^\top)$. Thus for $\xi\sim\mathcal N(0,I-uu^\top)$ independent of $Z$, the batch gradient has the same distribution as $r(Zu+\sqrt Z\,\xi)/B$. At $w=0$ it’s zero. We use fresh draws with seed $1234+B$, 80 replicas and a recording interval of 512 examples for the main comparison.

With the small-fluctuation approximation we integrate

$$
\dot r=-\frac{\eta_Br}{B\sqrt V},\qquad
\dot V=\lambda_B\big((1+64/B)r^2-V\big)
$$

from $r(0)=\|w_0\|$ and $V(0)=(1+64/B)r(0)^2$ using SciPy’s solve_ivp with relative tolerance $10^{-8}$ and absolute tolerance $10^{-10}$. The predicted first coordinate is $0.25r(n)/r(0)$.

**Digits.** We use seed 0 for the stratified split and seed 2026 for the shared PyTorch initialization. The inputs were standardized with full-dataset statistics, so we use these runs to study training loss. We compute the gradient moments on the training set at initialization and use independent sampling with replacement, seed $1000+B$, 18 vectorized replicas and a recording interval of 512 examples. We match the initial EMA and use a fixed $10^{-12}$ stabilizer inside the square root over all 81,920 examples.

**Finite calibration samples.** With $M_c\ge2$ independent gradients at fixed weights and $\widehat g=M_c^{-1}\sum_j g_j$, one way to estimate the two moments is

$$
\begin{aligned}
\widehat{\operatorname{tr}C}
&=\frac1{M_c-1}\sum_j\|g_j-\widehat g\|^2,\\
\widehat{\|g\|^2}
&=\|\widehat g\|^2-\widehat{\operatorname{tr}C}/M_c.
\end{aligned}
$$

Both estimates are unbiased. This follows by expanding $\sum_j\|g_j-\widehat g\|^2=\sum_j\|g_j-g\|^2-M_c\|\widehat g-g\|^2$ and using $\mathbb E\|\widehat g\|^2=\|g\|^2+\operatorname{tr}C/M_c$. Their ratio can still be biased and becomes unreliable when the estimated squared mean is small or nonpositive. This is a possible correction. The language-model logs alone don’t tell us whether it was used.

**Language-model schedules.** The nine loss logs share a grid of 51 observations spaced 1,000 sequences apart. The reference and adaptive schedule logs have 50 entries each, including initialization, and the SDE schedules have one each. At every calibration the ratio of the recorded gradient moments agrees with the logged crossover to floating-point precision. The four adaptive runs use the same crossover sequence as the reference. Their learning rates, EMA coefficients and stabilizers agree with the formulas above, and the EMA and hyperparameters agree between loss and schedule logs at shared timestamps.

*Table 5. Initial moving averages and stabilizers for the TinyStories runs.*

| Method | $B$ | $v_{B,0}$ | $\varepsilon_B(0)$ |
|---|---:|---:|---:|
| Reference | 1 | 1050.58543 | $1.00000\times10^{-12}$ |
| Adaptive | 5 | 568.36635 | $5.41000\times10^{-13}$ |
| Adaptive | 10 | 508.08897 | $4.83625\times10^{-13}$ |
| Adaptive | 20 | 477.95027 | $4.54937\times10^{-13}$ |
| Adaptive | 25 | 471.92254 | $4.491996\times10^{-13}$ |
| SDE | 5 | 210.11709 | $2.00000\times10^{-13}$ |
| SDE | 10 | 105.05854 | $1.00000\times10^{-13}$ |
| SDE | 20 | 52.52927 | $5.00000\times10^{-14}$ |
| SDE | 25 | 42.02342 | $4.00000\times10^{-14}$ |

**Why updating the crossover changes the argument.** Suppose the inputs along a common reference path satisfy $Q_B(n)=q(n)Q_1(n)$ with $q(n)>0$ differentiable. To match the weights using $\eta_B(n)=B\sqrt{q(n)}\,\eta_1$, we’d like to have $V_B(n)=q(n)V_1(n)$. But

$$
\begin{aligned}
\frac{d}{dn}\big(q(n)V_1(n)\big)
&=q(n)\dot V_1(n)+q'(n)V_1(n),\\
\lambda\big(Q_B(n)-q(n)V_1(n)\big)
&=q(n)\dot V_1(n).
\end{aligned}
$$

Since $V_1>0$, the two expressions can only agree throughout the interval if $q$ is constant. With a piecewise constant schedule, the desired moving average jumps at each change unless we also rescale its state, and the true ratio can still vary between measurements. This is why we treat the reference-adaptive schedule as a heuristic.

**Reproducibility.** The small-model summaries come from the longer runs used in the project presentation. The language-model results and diagnostics come from the saved CSVs. We didn’t independently rerun these experiments for the writeup. The logs alone leave several implementation details open, including the exact moment estimator, any EMA rescaling at calibration boundaries, the seeds, the data sampling and the evaluation code. Repeated trials and a comparison that varies only the learning rate with the same EMA settings and initialization would help us separate these effects.
