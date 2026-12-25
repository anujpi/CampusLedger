package org.anuj.campusledger;

import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Two requests at once, made repeatable: the second starts after the first has done its work but not committed. */
public final class Race {
    private Race() {
    }

    /** Returns what the second call threw, or null if it succeeded. */
    public static Throwable second(PlatformTransactionManager transactions, Runnable first, Runnable second) {
        var firstDone = new CountDownLatch(1);
        var holder = CompletableFuture.runAsync(() -> new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            first.run();
            firstDone.countDown();
            pause();
        }));
        try {
            if (!firstDone.await(10, TimeUnit.SECONDS)) {
                holder.join();
                throw new IllegalStateException("The first call did not finish");
            }
            second.run();
            return null;
        } catch (InterruptedException e) {
            throw new IllegalStateException(e);
        } catch (RuntimeException e) {
            return e;
        } finally {
            holder.join();
        }
    }

    private static void pause() {
        try {
            Thread.sleep(500);
        } catch (InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }
}
